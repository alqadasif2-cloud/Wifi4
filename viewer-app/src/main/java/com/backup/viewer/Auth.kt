package com.backup.viewer

import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

/** تسجيل الدخول باسم المستخدم فقط عبر Firebase Auth لربط الهاتفين تلقائياً بنفس الحساب. */
object AuthHelper {
    private const val PREFS = "account_prefs"
    private const val KEY_USERNAME = "username"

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

    fun friendlyError(e: Exception): String {
        val m = e.message.orEmpty()
        return when {
            m.contains("OPERATION_NOT_ALLOWED", true) || m.contains("CONFIGURATION_NOT_FOUND", true) ->
                "يرجى تفعيل Email/Password في Firebase Authentication من لوحة Firebase"
            m.contains("EMAIL_ALREADY_IN_USE", true) ->
                "هذا الاسم مسجّل مسبقاً بكلمة مرور قديمة — اختر اسم مستخدم جديداً"
            m.contains("INVALID_LOGIN_CREDENTIALS", true) || m.contains("WRONG_PASSWORD", true) || m.contains("USER_NOT_FOUND", true) ->
                "تعذر تسجيل الدخول بهذا الاسم — جرّب اسم مستخدم جديداً"
            else -> m.ifBlank { "تعذر إتمام العملية" }
        }
    }
}

@Composable
fun LoginScreen(ctx: Context, onSuccess: () -> Unit) {
    var username by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    fun submit() {
        val u = username.trim()
        if (u.isEmpty()) {
            error = "أدخل اسم المستخدم"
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
                try {
                    auth.signInWithEmailAndPassword(email, accessKey).await()
                } catch (signInErr: Exception) {
                    val msg = signInErr.message.orEmpty()
                    val shouldTryCreate = msg.contains("USER_NOT_FOUND", true) ||
                        msg.contains("INVALID_LOGIN_CREDENTIALS", true)
                    if (!shouldTryCreate) throw signInErr
                    auth.createUserWithEmailAndPassword(email, accessKey).await()
                }
                AuthHelper.saveUsername(ctx, u)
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
            .padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text("النسخ الاحتياطية", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
        Spacer(Modifier.height(6.dp))
        Text("أدخل اسم المستخدم فقط للدخول بنفس الحساب المستخدم في التطبيق 11", fontSize = 13.sp, color = Color(0xFF475569))
        Spacer(Modifier.height(20.dp))

        OutlinedTextField(
            value = username,
            onValueChange = { username = it; if (error != null) error = null },
            label = { Text("اسم المستخدم") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        if (!error.isNullOrBlank()) {
            Spacer(Modifier.height(12.dp))
            Text(error!!, color = Color(0xFFDC2626), fontSize = 12.sp, lineHeight = 18.sp)
        }

        Spacer(Modifier.height(18.dp))
        Button(
            onClick = { submit() },
            enabled = !busy,
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text(if (busy) "جارٍ الدخول..." else "دخول")
        }
    }
}
