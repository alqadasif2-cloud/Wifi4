package com.backup.source

import android.content.Context
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

data class CountryDialCode(
    val iso: String,
    val nameAr: String,
    val nameEn: String,
    val dialCode: String,
    val flag: String,
    val example: String
)

private val COUNTRIES = listOf(
    CountryDialCode("YE", "اليمن", "Yemen", "+967", "🇾🇪", "771234567"),
    CountryDialCode("SA", "السعودية", "Saudi Arabia", "+966", "🇸🇦", "501234567"),
    CountryDialCode("AE", "الإمارات", "United Arab Emirates", "+971", "🇦🇪", "501234567"),
    CountryDialCode("EG", "مصر", "Egypt", "+20", "🇪🇬", "1012345678"),
    CountryDialCode("JO", "الأردن", "Jordan", "+962", "🇯🇴", "791234567"),
    CountryDialCode("IQ", "العراق", "Iraq", "+964", "🇮🇶", "7701234567"),
    CountryDialCode("OM", "عُمان", "Oman", "+968", "🇴🇲", "91234567"),
    CountryDialCode("KW", "الكويت", "Kuwait", "+965", "🇰🇼", "50123456"),
    CountryDialCode("QA", "قطر", "Qatar", "+974", "🇶🇦", "50123456"),
    CountryDialCode("BH", "البحرين", "Bahrain", "+973", "🇧🇭", "36123456"),
    CountryDialCode("PS", "فلسطين", "Palestine", "+970", "🇵🇸", "591234567"),
    CountryDialCode("LB", "لبنان", "Lebanon", "+961", "🇱🇧", "71123456"),
    CountryDialCode("SY", "سوريا", "Syria", "+963", "🇸🇾", "944123456"),
    CountryDialCode("SD", "السودان", "Sudan", "+249", "🇸🇩", "911234567"),
    CountryDialCode("LY", "ليبيا", "Libya", "+218", "🇱🇾", "911234567"),
    CountryDialCode("TN", "تونس", "Tunisia", "+216", "🇹🇳", "20123456"),
    CountryDialCode("DZ", "الجزائر", "Algeria", "+213", "🇩🇿", "551234567"),
    CountryDialCode("MA", "المغرب", "Morocco", "+212", "🇲🇦", "612345678"),
    CountryDialCode("MR", "موريتانيا", "Mauritania", "+222", "🇲🇷", "22123456"),
    CountryDialCode("SO", "الصومال", "Somalia", "+252", "🇸🇴", "611234567"),
    CountryDialCode("DJ", "جيبوتي", "Djibouti", "+253", "🇩🇯", "77123456"),
    CountryDialCode("KM", "جزر القمر", "Comoros", "+269", "🇰🇲", "3212345"),
    CountryDialCode("TR", "تركيا", "Turkey", "+90", "🇹🇷", "5012345678"),
    CountryDialCode("US", "الولايات المتحدة", "United States", "+1", "🇺🇸", "2025550148"),
    CountryDialCode("GB", "المملكة المتحدة", "United Kingdom", "+44", "🇬🇧", "7700900123"),
    CountryDialCode("DE", "ألمانيا", "Germany", "+49", "🇩🇪", "15123456789"),
    CountryDialCode("FR", "فرنسا", "France", "+33", "🇫🇷", "612345678"),
    CountryDialCode("IN", "الهند", "India", "+91", "🇮🇳", "9876543210"),
    CountryDialCode("PK", "باكستان", "Pakistan", "+92", "🇵🇰", "3012345678"),
    CountryDialCode("MY", "ماليزيا", "Malaysia", "+60", "🇲🇾", "123456789"),
    CountryDialCode("ID", "إندونيسيا", "Indonesia", "+62", "🇮🇩", "81234567890"),
    CountryDialCode("CN", "الصين", "China", "+86", "🇨🇳", "13800138000"),
    CountryDialCode("ET", "إثيوبيا", "Ethiopia", "+251", "🇪🇹", "911234567"),
    CountryDialCode("RU", "روسيا", "Russia", "+7", "🇷🇺", "9123456789")
)

private fun normalizeArabicDigits(raw: String): String {
    val arabic = "٠١٢٣٤٥٦٧٨٩"
    val persian = "۰۱۲۳۴۵۶۷۸۹"
    val sb = StringBuilder(raw.length)
    for (ch in raw) {
        val ai = arabic.indexOf(ch)
        val pi = persian.indexOf(ch)
        when {
            ai >= 0 -> sb.append('0' + ai)
            pi >= 0 -> sb.append('0' + pi)
            else -> sb.append(ch)
        }
    }
    return sb.toString()
}

private fun composeFullPhone(country: CountryDialCode, localRaw: String): String {
    var digits = normalizeArabicDigits(localRaw).filter { it.isDigit() }
    val dialDigits = country.dialCode.removePrefix("+")
    if (digits.startsWith("00$dialDigits")) {
        digits = digits.removePrefix("00$dialDigits")
    } else if (digits.length > dialDigits.length + 6 && digits.startsWith(dialDigits)) {
        digits = digits.removePrefix(dialDigits)
    }
    digits = digits.trimStart('0')
    return if (digits.isEmpty()) "" else (country.dialCode + digits).take(32)
}

private fun hasValidLocalDigits(localRaw: String): Boolean {
    val d = normalizeArabicDigits(localRaw).filter { it.isDigit() }.trimStart('0')
    return d.length in 6..15
}

private fun normalizeCountryQuery(raw: String): String =
    normalizeArabicDigits(raw).trim().lowercase()
        .replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')
        .replace('ة', 'ه').replace('ى', 'ي')

/** تحويل اسم المستخدم إلى معرّف بريد داخلي لحسابات Firebase Auth (دخول بالاسم فقط / إنشاء حساب بالاسم ورقم الهاتف فقط). */
object AuthHelper {
    private const val PREFS = "account_prefs"
    private const val KEY_USERNAME = "username"
    private const val KEY_PHONE = "phone"
    private const val KEY_ERR = "last_err"

    fun normalizeUsername(raw: String): String =
        raw.trim().lowercase().replace(Regex("[^a-z0-9._-]"), "")

    fun toEmail(username: String): String {
        val clean = normalizeUsername(username)
        require(clean.isNotEmpty()) { "اسم المستخدم يجب أن يحتوي على أحرف أو أرقام إنجليزية" }
        return "$clean@backup.app"
    }

    fun deriveAccessKey(username: String): String {
        val clean = normalizeUsername(username)
        require(clean.isNotEmpty()) { "اسم المستخدم يجب أن يحتوي على أحرف أو أرقام إنجليزية" }
        val input = "backup-user-only:$clean"
        var h1 = 0x811c9dc5.toInt()
        for (ch in input) {
            h1 = h1 xor ch.code
            h1 *= 0x01000193
        }
        var h2 = 0x9e3779b9.toInt()
        for (i in input.length - 1 downTo 0) {
            h2 = h2 xor input[i].code
            h2 *= 0x01000193
        }
        val p1 = h1.toUInt().toString(16).padStart(8, '0')
        val p2 = h2.toUInt().toString(16).padStart(8, '0')
        return "u_$p1$p2"
    }

    fun getSavedUsername(c: Context): String {
        val saved = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_USERNAME, null)?.trim()
        if (!saved.isNullOrEmpty()) return saved
        val emailName = FirebaseAuth.getInstance().currentUser?.email?.substringBefore("@").orEmpty()
        return emailName.ifBlank { "—" }
    }

    fun saveUsername(c: Context, username: String) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_USERNAME, username.trim())
            .apply()
    }

    fun getSavedPhone(c: Context): String =
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_PHONE, null)?.trim().orEmpty()

    fun savePhone(c: Context, phoneNumber: String) {
        val clean = phoneNumber.trim().take(32)
        val editor = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        if (clean.isNotEmpty()) editor.putString(KEY_PHONE, clean) else editor.remove(KEY_PHONE)
        editor.apply()
    }

    fun setLastError(c: Context, msg: String?) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_ERR, msg).apply()
    }

    fun getLastError(c: Context): String? =
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ERR, null)

    /** حفظ بيانات الحساب التعريفية في profiles/{uid} بدون استبدال رقم الهاتف المحفوظ بقيمة فارغة أو تعديل createdAt. */
    suspend fun syncUserProfile(
        uid: String,
        username: String,
        phoneNumber: String = "",
        isCreate: Boolean = false,
        ctx: Context? = null
    ): String {
        val safeName = username.trim().take(64).ifEmpty { "user" }
        val incomingPhone = phoneNumber.trim().take(32)
        val docRef = FirebaseFirestore.getInstance(BuildConfig.FIRESTORE_DB_ID)
            .collection("profiles")
            .document(uid)
        return try {
            val snap = docRef.get().await()
            if (!snap.exists()) {
                val createdPhone = incomingPhone.ifEmpty { ctx?.let { getSavedPhone(it) }.orEmpty().take(32) }
                docRef.set(
                    mapOf(
                        "uid" to uid,
                        "username" to safeName,
                        "phoneNumber" to createdPhone,
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
                if (ctx != null && createdPhone.isNotEmpty()) savePhone(ctx, createdPhone)
                createdPhone
            } else {
                val existingPhone = snap.getString("phoneNumber")?.trim()?.take(32).orEmpty()
                val existingName = snap.getString("username")?.trim()?.take(64).orEmpty().ifEmpty { safeName }
                val nextPhone = existingPhone.ifEmpty { incomingPhone }
                val nextName = if (safeName != "user") safeName else existingName
                if (nextPhone != existingPhone || nextName != existingName) {
                    docRef.update(
                        mapOf(
                            "username" to nextName,
                            "phoneNumber" to nextPhone,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
                if (ctx != null && nextPhone.isNotEmpty()) savePhone(ctx, nextPhone)
                nextPhone
            }
        } catch (_: Exception) {
            // لا نحجب تسجيل الدخول إذا تعذّر تحديث الملف الشخصي مؤقتاً
            incomingPhone
        }
    }

    fun friendlyError(e: Exception): String {
        val m = e.message.orEmpty()
        return when {
            m.contains("OPERATION_NOT_ALLOWED", true) || m.contains("CONFIGURATION_NOT_FOUND", true) ->
                "يرجى تفعيل Email/Password في Firebase Authentication من لوحة Firebase"
            m.contains("EMAIL_ALREADY_IN_USE", true) ->
                "اسم المستخدم مسجّل مسبقاً — اضغط «تسجيل الدخول» أو اختر اسماً آخر"
            m.contains("INVALID_LOGIN_CREDENTIALS", true) || m.contains("WRONG_PASSWORD", true) || m.contains("USER_NOT_FOUND", true) ->
                "هذا الاسم غير مسجّل بعد — اضغط «إنشاء حساب جديد» وأدخل رقم الهاتف"
            else -> m.ifBlank { "تعذر إتمام العملية" }
        }
    }
}

@Composable
fun LoginScreen(ctx: Context, onSuccess: () -> Unit) {
    var isCreateMode by remember { mutableStateOf(false) }
    var username by remember { mutableStateOf("") }
    var selectedCountry by remember { mutableStateOf(COUNTRIES.first()) } // اليمن (+967) افتراضياً
    var showCountryPicker by remember { mutableStateOf(false) }
    var countryQuery by remember { mutableStateOf("") }
    var phoneNumber by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    val validPhone = hasValidLocalDigits(phoneNumber)

    fun submit(createAccount: Boolean) {
        val u = username.trim()
        val fullPhone = composeFullPhone(selectedCountry, phoneNumber)
        if (u.isEmpty()) {
            error = "أدخل اسم المستخدم"
            return
        }
        if (createAccount && (!validPhone || fullPhone.isEmpty())) {
            error = "يرجى إدخال رقم هاتف صحيح أولاً — لا يمكن إنشاء الحساب بدون رقم"
            return
        }
        val email = try {
            AuthHelper.toEmail(u)
        } catch (e: Exception) {
            error = e.message
            return
        }
        val accessKey = AuthHelper.deriveAccessKey(u)
        busy = true
        error = null
        scope.launch {
            try {
                val auth = FirebaseAuth.getInstance()
                if (createAccount) {
                    AuthHelper.savePhone(ctx, fullPhone)
                    AuthHelper.saveUsername(ctx, u)
                } else {
                    AuthHelper.savePhone(ctx, "")
                }
                val res = if (createAccount) {
                    auth.createUserWithEmailAndPassword(email, accessKey).await()
                } else {
                    auth.signInWithEmailAndPassword(email, accessKey).await()
                }
                val uid = res.user?.uid ?: auth.currentUser?.uid
                if (uid != null) {
                    AuthHelper.syncUserProfile(uid, u, if (createAccount) fullPhone else "", createAccount, ctx)
                }
                AuthHelper.saveUsername(ctx, u)
                AuthHelper.setLastError(ctx, null)
                onSuccess()
            } catch (e: Exception) {
                if (createAccount) AuthHelper.savePhone(ctx, "")
                error = AuthHelper.friendlyError(e)
            } finally {
                busy = false
            }
        }
    }

    if (showCountryPicker) {
        val q = normalizeCountryQuery(countryQuery)
        val filtered = COUNTRIES.filter { c ->
            if (q.isEmpty()) true
            else normalizeCountryQuery(c.nameAr).contains(q) ||
                c.nameEn.lowercase().contains(q) ||
                c.dialCode.removePrefix("+").contains(q.removePrefix("+")) ||
                c.iso.lowercase().contains(q)
        }
        AlertDialog(
            onDismissRequest = { showCountryPicker = false },
            title = { Text("اختر الدولة ومفتاح الاتصال", fontSize = 16.sp, fontWeight = FontWeight.Bold) },
            text = {
                Column(Modifier.fillMaxWidth()) {
                    OutlinedTextField(
                        value = countryQuery,
                        onValueChange = { countryQuery = it },
                        label = { Text("ابحث باسم الدولة أو المفتاح") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(10.dp))
                    LazyColumn(Modifier.heightIn(max = 280.dp)) {
                        items(filtered) { item ->
                            Row(
                                Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        selectedCountry = item
                                        showCountryPicker = false
                                        countryQuery = ""
                                    }
                                    .padding(vertical = 10.dp, horizontal = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("${item.flag}  ${item.nameAr} (${item.nameEn})", fontSize = 13.sp, modifier = Modifier.weight(1f))
                                Text(item.dialCode, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color(0xFF2563EB))
                            }
                            HorizontalDivider(color = Color(0xFFF1F5F9))
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showCountryPicker = false }) { Text("إغلاق") }
            }
        )
    }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text("11", fontSize = 30.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
        Spacer(Modifier.height(20.dp))

        OutlinedTextField(
            value = username,
            onValueChange = { username = it; if (error != null) error = null },
            label = { Text("اسم المستخدم") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        if (isCreateMode) {
            Spacer(Modifier.height(12.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedButton(
                    onClick = { showCountryPicker = true },
                    shape = RoundedCornerShape(12.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 14.dp)
                ) {
                    Text("${selectedCountry.flag} ${selectedCountry.dialCode}", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
                OutlinedTextField(
                    value = phoneNumber,
                    onValueChange = { phoneNumber = it; if (error != null) error = null },
                    label = { Text("رقم الهاتف") },
                    placeholder = { Text(selectedCountry.example) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier.weight(1f)
                )
            }
            val preview = composeFullPhone(selectedCountry, phoneNumber)
            if (preview.isNotEmpty()) {
                Spacer(Modifier.height(4.dp))
                Text(preview, fontSize = 11.sp, color = Color(0xFF475569))
            }
        }

        if (!error.isNullOrBlank()) {
            Spacer(Modifier.height(12.dp))
            Text(error!!, color = Color(0xFFDC2626), fontSize = 12.sp, lineHeight = 18.sp)
        }

        Spacer(Modifier.height(18.dp))
        if (isCreateMode) {
            Button(
                onClick = { submit(createAccount = true) },
                enabled = !busy && validPhone,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(if (busy) "جارٍ إنشاء الحساب..." else "إنشاء الحساب")
            }
            Spacer(Modifier.height(8.dp))
            OutlinedButton(
                onClick = {
                    isCreateMode = false
                    error = null
                },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("العودة إلى تسجيل الدخول")
            }
        } else {
            Button(
                onClick = { submit(createAccount = false) },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(if (busy) "جارٍ الدخول..." else "تسجيل الدخول")
            }
            Spacer(Modifier.height(8.dp))
            OutlinedButton(
                onClick = {
                    isCreateMode = true
                    error = null
                },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("إنشاء حساب جديد")
            }
        }
    }
}
