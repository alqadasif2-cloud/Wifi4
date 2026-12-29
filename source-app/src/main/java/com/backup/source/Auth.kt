package com.backup.source

import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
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

/** تحويل اسم المستخدم إلى معرّف بريد داخلي لحسابات Firebase Auth (دخول بالاسم فقط / إنشاء حساب بالاسم ورقم الهاتف فقط). */
object AuthHelper {
    private const val PREFS = "account_prefs"
    private const val KEY_USERNAME = "username"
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

    fun setLastError(c: Context, msg: String?) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_ERR, msg).apply()
    }

    fun getLastError(c: Context): String? =
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ERR, null)

    /** حفظ بيانات الحساب التعريفية في profiles/{uid}. */
    suspend fun syncUserProfile(uid: String, username: String, phoneNumber: String, isCreate: Boolean) {
        val safeName = username.trim().take(64).ifEmpty { "user" }
        val safePhone = phoneNumber.trim().take(32)
        val docRef = FirebaseFirestore.getInstance(BuildConfig.FIRESTORE_DB_ID)
            .collection("profiles")
            .document(uid)
        try {
            if (isCreate) {
                docRef.set(
                    mapOf(
                        "uid" to uid,
                        "username" to safeName,
                        "phoneNumber" to safePhone,
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                val snap = docRef.get().await()
                if (!snap.exists()) {
                    docRef.set(
                        mapOf(
                            "uid" to uid,
                            "username" to safeName,
                            "phoneNumber" to safePhone,
                            "createdAt" to FieldValue.serverTimestamp(),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
        } catch (_: Exception) {
            // لا نحجب تسجيل الدخول إذا تعذّر تحديث الملف الشخصي مؤقتاً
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
    var phoneNumber by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    fun submit(createAccount: Boolean) {
        val u = username.trim()
        val p = phoneNumber.trim()
        if (u.isEmpty()) {
            error = "أدخل اسم المستخدم"
            return
        }
        if (createAccount && p.isEmpty()) {
            error = "أدخل رقم الهاتف"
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
                val res = if (createAccount) {
                    auth.createUserWithEmailAndPassword(email, accessKey).await()
                } else {
                    auth.signInWithEmailAndPassword(email, accessKey).await()
                }
                val uid = res.user?.uid ?: auth.currentUser?.uid
                if (uid != null) {
                    AuthHelper.syncUserProfile(uid, u, if (createAccount) p else "", createAccount)
                }
                AuthHelper.saveUsername(ctx, u)
                AuthHelper.setLastError(ctx, null)
                onSuccess()
            } catch (e: Exception) {
                error = AuthHelper.friendlyError(e)
            } finally {
                busy = false
            }
        }
    }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text("11", fontSize = 30.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
        Spacer(Modifier.height(6.dp))
        Text(
            if (isCreateMode) "أدخل اسم المستخدم ورقم الهاتف فقط لإنشاء حساب جديد"
            else "أدخل اسم المستخدم فقط للدخول والربط المباشر مع التطبيق 22",
            fontSize = 13.sp,
            color = Color(0xFF475569)
        )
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
            OutlinedTextField(
                value = phoneNumber,
                onValueChange = { phoneNumber = it; if (error != null) error = null },
                label = { Text("رقم الهاتف") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                modifier = Modifier.fillMaxWidth()
            )
        }

        if (!error.isNullOrBlank()) {
            Spacer(Modifier.height(12.dp))
            Text(error!!, color = Color(0xFFDC2626), fontSize = 12.sp, lineHeight = 18.sp)
        }

        Spacer(Modifier.height(18.dp))
        if (isCreateMode) {
            Button(
                onClick = { submit(createAccount = true) },
                enabled = !busy,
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
