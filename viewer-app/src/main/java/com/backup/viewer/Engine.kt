package com.backup.viewer

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.Source
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

const val SMS = "sms"
const val CALLS = "calls"
const val CONTACTS = "contacts"
const val APPS = "apps"
val SECTIONS = listOf(SMS, CALLS, CONTACTS)

data class UserPresence(
    val online: Boolean,
    val lastSeenMs: Long,
    val networkType: String = "unknown",
    val appsCount: Int = 0
)

data class InstalledApp(
    val name: String,
    val packageName: String
)

data class UserProfile(
    val uid: String,
    val username: String,
    val phoneNumber: String,
    val createdAtMs: Long = 0L
)

data class RegistrationRequest(
    val uid: String,
    val username: String,
    val phoneNumber: String,
    val status: String,
    val createdAtMs: Long = 0L
)

/**
 * يستمع إلى users/{uid}/meta/state و files و updates في Firestore مباشرة،
 * ويدعم وضع المالك (admin) لاستعراض جميع المستخدمين وبيانات كل مستخدم وحذفه.
 */
object Engine {
    private const val BOOTSTRAP_ADMIN_EMAIL = "lat53312@gmail.com"
    private const val OWNER_UID = "uRVaOWcCLOcm8eWQNolPjryhvco2"

    var version by mutableIntStateOf(0)
    var status by mutableStateOf("جارٍ الاتصال...")
    var ready by mutableStateOf(false)
    var errorMsg by mutableStateOf<String?>(null)

    var roleChecking by mutableStateOf(false)
    var isAdmin by mutableStateOf(false)
    var users by mutableStateOf<List<UserProfile>>(emptyList())
    var usersLoading by mutableStateOf(false)
    var usersError by mutableStateOf<String?>(null)
    var selectedUser by mutableStateOf<UserProfile?>(null)
    var requests by mutableStateOf<List<RegistrationRequest>>(emptyList())
    var presence by mutableStateOf<UserPresence?>(null)
    var presenceByUid by mutableStateOf<Map<String, UserPresence>>(emptyMap())
    var appsList by mutableStateOf<List<InstalledApp>>(emptyList())
    var appsUpdatedAtMs by mutableStateOf(0L)

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val mutex = Mutex()
    private var metaReg: ListenerRegistration? = null
    private var updReg: ListenerRegistration? = null
    private var presenceReg: ListenerRegistration? = null
    private var appsReg: ListenerRegistration? = null
    private var usersReg: ListenerRegistration? = null
    private var requestsReg: ListenerRegistration? = null
    private val ownerPresenceRegs = HashMap<String, ListenerRegistration>()
    private var curEpoch = 0L
    private var activeUid: String? = null

    private const val PRESENCE_ONLINE_THRESHOLD_MS = 90_000L

    fun isPresenceOnline(p: UserPresence?, nowMs: Long = System.currentTimeMillis()): Boolean {
        if (p == null || !p.online || p.lastSeenMs <= 0L) return false
        return nowMs - p.lastSeenMs <= PRESENCE_ONLINE_THRESHOLD_MS
    }

    fun networkLabel(networkType: String): String = when (networkType) {
        "wifi" -> "Wi-Fi"
        "cellular" -> "بيانات الهاتف"
        "offline" -> "بدون إنترنت"
        else -> ""
    }

    fun formatLastSeen(ms: Long, nowMs: Long = System.currentTimeMillis()): String {
        if (ms <= 0L) return "غير معروف"
        val diffSec = ((nowMs - ms) / 1000L).coerceAtLeast(0L)
        if (diffSec < 60L) return "منذ لحظات"
        val diffMin = diffSec / 60L
        if (diffMin < 60L) return when (diffMin) {
            1L -> "منذ دقيقة"
            2L -> "منذ دقيقتين"
            else -> "منذ $diffMin د"
        }
        val d = Date(ms)
        val now = Date(nowMs)
        val timeStr = SimpleDateFormat("HH:mm", Locale.US).format(d)
        val dayFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val dKey = dayFmt.format(d)
        val todayKey = dayFmt.format(now)
        if (dKey == todayKey) return "اليوم $timeStr"
        val yestKey = dayFmt.format(Date(nowMs - 86_400_000L))
        if (dKey == yestKey) return "أمس $timeStr"
        return "$dKey $timeStr"
    }

    private fun parseInstalledAppLine(line: String): InstalledApp? {
        val trimmed = line.trim()
        if (trimmed.isEmpty()) return null
        val idx = trimmed.indexOf(" | ")
        if (idx < 0) return InstalledApp(name = trimmed, packageName = "")
        val name = trimmed.substring(0, idx).trim()
        val pkg = trimmed.substring(idx + 3).trim()
        if (name.isEmpty() && pkg.isEmpty()) return null
        return InstalledApp(name = name.ifEmpty { pkg }, packageName = pkg)
    }

    fun file(c: Context, s: String) = File(c.filesDir, "$s.txt")
    private fun prefs(c: Context) = c.getSharedPreferences("viewer", Context.MODE_PRIVATE)
    private fun nowText() = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())

    fun wipe(c: Context) {
        SECTIONS.forEach { file(c, it).delete() }
        prefs(c).edit().clear().apply()
        ready = false
        errorMsg = null
        version++
    }

    fun stopDataListeners() {
        metaReg?.remove(); metaReg = null
        updReg?.remove(); updReg = null
        presenceReg?.remove(); presenceReg = null
        appsReg?.remove(); appsReg = null
        presence = null
        appsList = emptyList()
        appsUpdatedAtMs = 0L
        curEpoch = 0L
        activeUid = null
    }

    private fun clearOwnerPresenceListeners() {
        ownerPresenceRegs.values.forEach { it.remove() }
        ownerPresenceRegs.clear()
        presenceByUid = emptyMap()
    }

    fun stop() {
        stopDataListeners()
        clearOwnerPresenceListeners()
        usersReg?.remove(); usersReg = null
        requestsReg?.remove(); requestsReg = null
        selectedUser = null
        isAdmin = false
        roleChecking = false
        users = emptyList()
        requests = emptyList()
        usersLoading = false
        usersError = null
    }

    private fun firestore(): FirebaseFirestore =
        FirebaseFirestore.getInstance(BuildConfig.FIRESTORE_DB_ID)

    fun checkRoleAndStart(c: Context) {
        stop()
        val app = c.applicationContext
        val user = FirebaseAuth.getInstance().currentUser
        if (user == null) {
            ready = false
            status = "يرجى تسجيل الدخول"
            return
        }
        roleChecking = true
        val uid = user.uid
        scope.launch {
            val adminByEmail = user.email.equals(BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true) && user.isEmailVerified
            val adminByUid = uid == OWNER_UID
            var roleCheckErr: String? = null
            val adminByMarker = if (adminByEmail || adminByUid) {
                true
            } else {
                try {
                    firestore().collection("admins").document(uid).get(Source.SERVER).await().exists()
                } catch (serverErr: Exception) {
                    roleCheckErr = serverErr.message
                    try {
                        firestore().collection("admins").document(uid).get(Source.CACHE).await().exists()
                    } catch (_: Exception) {
                        false
                    }
                }
            }
            val granted = adminByEmail || adminByUid || adminByMarker
            withContext(Dispatchers.Main) {
                isAdmin = granted
                roleChecking = false
                if (granted) {
                    errorMsg = null
                    startUsersListener()
                } else {
                    start(app, uid)
                    if (!roleCheckErr.isNullOrBlank()) {
                        errorMsg = "تعذر التحقق من صلاحية المالك ($uid): $roleCheckErr"
                    }
                }
            }
        }
    }

    fun startUsersListener() {
        usersReg?.remove()
        usersLoading = true
        usersError = null
        usersReg = firestore().collection("profiles")
            .limit(200)
            .addSnapshotListener { snap, err ->
                usersLoading = false
                if (err != null) {
                    usersError = err.message ?: "تعذر تحميل قائمة المستخدمين"
                    return@addSnapshotListener
                }
                val list = snap?.documents?.mapNotNull { d ->
                    val id = d.getString("uid") ?: d.id
                    val name = d.getString("username")?.trim().orEmpty().ifEmpty { "—" }
                    val phone = d.getString("phoneNumber")?.trim().orEmpty()
                    val ts = d.getTimestamp("createdAt")?.toDate()?.time ?: 0L
                    UserProfile(uid = id, username = name, phoneNumber = phone, createdAtMs = ts)
                }?.sortedByDescending { it.createdAtMs } ?: emptyList()
                users = list
                syncOwnerPresenceListeners(list.take(30).map { it.uid }.toSet())
            }
        startRequestsListener()
    }

    private fun syncOwnerPresenceListeners(targetUids: Set<String>) {
        val toRemove = ownerPresenceRegs.keys.filter { it !in targetUids }
        for (uid in toRemove) {
            ownerPresenceRegs.remove(uid)?.remove()
        }
        if (toRemove.isNotEmpty()) {
            presenceByUid = presenceByUid.filterKeys { it in targetUids }
        }
        val db = firestore()
        for (uid in targetUids) {
            if (ownerPresenceRegs.containsKey(uid)) continue
            ownerPresenceRegs[uid] = db.collection("users").document(uid)
                .collection("meta").document("presence")
                .addSnapshotListener { snap, err ->
                    if (err != null) return@addSnapshotListener
                    if (snap == null || !snap.exists()) {
                        if (presenceByUid.containsKey(uid)) {
                            presenceByUid = presenceByUid - uid
                        }
                        return@addSnapshotListener
                    }
                    val p = UserPresence(
                        online = snap.getBoolean("online") ?: false,
                        lastSeenMs = snap.getTimestamp("lastSeen")?.toDate()?.time ?: 0L,
                        networkType = snap.getString("networkType") ?: "unknown",
                        appsCount = (snap.getLong("appsCount") ?: 0L).toInt().coerceAtLeast(0)
                    )
                    presenceByUid = presenceByUid + (uid to p)
                }
        }
    }

    fun startRequestsListener() {
        requestsReg?.remove()
        requestsReg = firestore().collection("registrationRequests")
            .limit(200)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.mapNotNull { d ->
                    val id = d.getString("uid") ?: d.id
                    val name = d.getString("username")?.trim().orEmpty().ifEmpty { "—" }
                    val phone = d.getString("phoneNumber")?.trim().orEmpty()
                    val status = d.getString("status") ?: "pending"
                    val ts = d.getTimestamp("createdAt")?.toDate()?.time ?: 0L
                    RegistrationRequest(uid = id, username = name, phoneNumber = phone, status = status, createdAtMs = ts)
                }?.sortedByDescending { it.createdAtMs } ?: emptyList()
                requests = list
            }
    }

    fun decideRequest(req: RegistrationRequest, approve: Boolean, onDone: (Boolean, String?) -> Unit) {
        if (!isAdmin) {
            onDone(false, "هذه العملية مخصصة لحساب المالك فقط")
            return
        }
        scope.launch {
            try {
                val db = firestore()
                val reqRef = db.collection("registrationRequests").document(req.uid)
                if (!approve) {
                    reqRef.update(
                        mapOf(
                            "status" to "rejected",
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                } else {
                    val profileRef = db.collection("profiles").document(req.uid)
                    val existing = profileRef.get().await()
                    val batch = db.batch()
                    batch.update(
                        reqRef,
                        mapOf(
                            "status" to "approved",
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                    if (existing.exists()) {
                        batch.update(
                            profileRef,
                            mapOf(
                                "username" to req.username.take(64),
                                "phoneNumber" to req.phoneNumber.take(32),
                                "updatedAt" to FieldValue.serverTimestamp()
                            )
                        )
                    } else {
                        batch.set(
                            profileRef,
                            mapOf(
                                "uid" to req.uid,
                                "username" to req.username.take(64),
                                "phoneNumber" to req.phoneNumber.take(32),
                                "createdAt" to FieldValue.serverTimestamp(),
                                "updatedAt" to FieldValue.serverTimestamp()
                            )
                        )
                    }
                    batch.commit().await()
                }
                withContext(Dispatchers.Main) {
                    requests = requests.map {
                        if (it.uid == req.uid) it.copy(status = if (approve) "approved" else "rejected") else it
                    }
                    onDone(true, null)
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onDone(false, e.message ?: "تعذر حفظ القرار")
                }
            }
        }
    }

    fun selectUser(c: Context, profile: UserProfile) {
        selectedUser = profile
        start(c, profile.uid)
    }

    /** دخول المالك مباشرة إلى حساب أي مستخدم بالاسم دون الحاجة لكلمة المرور (مع البقاء بجلسة المالك الآمنة). */
    fun openUserByUsername(c: Context, rawUsername: String, onDone: (Boolean, String?) -> Unit) {
        if (!isAdmin) {
            onDone(false, "هذه الميزة مخصصة لحساب المالك فقط")
            return
        }
        val clean = rawUsername.trim()
        if (clean.isEmpty()) {
            onDone(false, "أدخل اسم المستخدم")
            return
        }
        val localMatch = users.firstOrNull {
            it.username.equals(clean, ignoreCase = true) || it.uid == clean
        }
        if (localMatch != null) {
            selectUser(c, localMatch)
            onDone(true, null)
            return
        }
        val app = c.applicationContext
        scope.launch {
            try {
                val snap = firestore().collection("profiles")
                    .whereEqualTo("username", clean)
                    .limit(1)
                    .get()
                    .await()
                val doc = snap.documents.firstOrNull() ?: if (clean.matches(Regex("^[a-zA-Z0-9_\\-]{1,128}$"))) {
                    val byId = firestore().collection("profiles").document(clean).get().await()
                    if (byId.exists()) byId else null
                } else null
                if (doc == null) {
                    val metaFallback = if (clean.matches(Regex("^[a-zA-Z0-9_\\-]{1,128}$"))) {
                        val m = firestore().collection("users").document(clean).collection("meta").document("state").get().await()
                        if (m.exists()) UserProfile(uid = clean, username = clean, phoneNumber = "", createdAtMs = 0L) else null
                    } else null
                    if (metaFallback != null) {
                        withContext(Dispatchers.Main) {
                            selectUser(app, metaFallback)
                            onDone(true, null)
                        }
                        return@launch
                    }
                    withContext(Dispatchers.Main) {
                        onDone(false, "لم يتم العثور على مستخدم بهذا الاسم أو المعرّف")
                    }
                    return@launch
                }
                val profile = UserProfile(
                    uid = doc.getString("uid") ?: doc.id,
                    username = doc.getString("username")?.trim().orEmpty().ifEmpty { clean },
                    phoneNumber = doc.getString("phoneNumber")?.trim().orEmpty(),
                    createdAtMs = doc.getTimestamp("createdAt")?.toDate()?.time ?: 0L
                )
                withContext(Dispatchers.Main) {
                    selectUser(app, profile)
                    onDone(true, null)
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onDone(false, e.message ?: "تعذر الدخول إلى الحساب")
                }
            }
        }
    }

    fun backToUsersList(c: Context) {
        stopDataListeners()
        wipe(c)
        selectedUser = null
    }

    fun start(c: Context, targetUid: String? = null) {
        stopDataListeners()
        val app = c.applicationContext
        val uid = targetUid ?: FirebaseAuth.getInstance().currentUser?.uid
        if (uid == null) {
            ready = false
            status = "يرجى تسجيل الدخول"
            return
        }
        activeUid = uid
        errorMsg = null
        val p = prefs(app)
        if (p.getString("uid", null) != uid) {
            wipe(app)
            prefs(app).edit().putString("uid", uid).apply()
        }
        ready = prefs(app).getLong("epoch", 0L) != 0L
        status = if (ready) "جارٍ التحديث..." else "متصل • بانتظار النسخة الأولى من التطبيق 11..."
        val db = firestore()
        presenceReg = db.collection("users").document(uid).collection("meta").document("presence")
            .addSnapshotListener { snap, err ->
                if (err != null || activeUid != uid) return@addSnapshotListener
                if (snap == null || !snap.exists()) {
                    presence = null
                    return@addSnapshotListener
                }
                presence = UserPresence(
                    online = snap.getBoolean("online") ?: false,
                    lastSeenMs = snap.getTimestamp("lastSeen")?.toDate()?.time ?: 0L,
                    networkType = snap.getString("networkType") ?: "unknown",
                    appsCount = (snap.getLong("appsCount") ?: 0L).toInt().coerceAtLeast(0)
                )
            }
        appsReg = db.collection("users").document(uid).collection("meta").document("apps")
            .addSnapshotListener { snap, err ->
                if (err != null || activeUid != uid) return@addSnapshotListener
                if (snap == null || !snap.exists()) {
                    appsList = emptyList()
                    appsUpdatedAtMs = 0L
                    return@addSnapshotListener
                }
                val rawItems = snap.get("items") as? List<*> ?: emptyList<Any>()
                appsList = rawItems.mapNotNull { item ->
                    if (item is String) parseInstalledAppLine(item) else null
                }.sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.name })
                appsUpdatedAtMs = snap.getTimestamp("updatedAt")?.toDate()?.time ?: 0L
            }
        metaReg = db.collection("users").document(uid).collection("meta").document("state")
            .addSnapshotListener { snap, err ->
                if (err != null) {
                    errorMsg = err.message ?: "تعذرت القراءة من Firestore"
                    status = "تعذر الاتصال"
                    return@addSnapshotListener
                }
                if (snap == null || !snap.exists()) {
                    ready = false
                    status = "لا توجد نسخة احتياطية لهذا الحساب بعد"
                    return@addSnapshotListener
                }
                val epoch = snap.getLong("epoch") ?: return@addSnapshotListener
                val raw = snap.get("parts") as? Map<*, *> ?: emptyMap<Any, Any>()
                val parts = HashMap<String, Int>()
                for (s in SECTIONS) parts[s] = (raw[s] as? Number)?.toInt() ?: 0
                scope.launch { mutex.withLock { onEpoch(app, uid, epoch, parts) } }
            }
    }

    private suspend fun onEpoch(c: Context, uid: String, epoch: Long, parts: Map<String, Int>) {
        if (activeUid != uid) return
        val p = prefs(c)
        if (p.getLong("epoch", 0L) != epoch) {
            status = "جارٍ تنزيل النسخة الأولى..."
            try {
                val files = firestore().collection("users").document(uid).collection("files")
                for (s in SECTIONS) {
                    val tmp = File(c.cacheDir, "$s.dl")
                    tmp.writeText("")
                    val n = parts[s] ?: 0
                    for (i in 0 until n) {
                        val d = files.document("${epoch}_${s}_$i").get().await()
                        val t = d.getString("text") ?: throw IllegalStateException("missing part")
                        tmp.appendText(t, Charsets.UTF_8)
                    }
                    tmp.copyTo(file(c, s), overwrite = true)
                    tmp.delete()
                }
            } catch (e: Exception) {
                if (activeUid != uid) return
                status = "تعذر التنزيل، ستتم إعادة المحاولة..."
                scope.launch { delay(15_000); mutex.withLock { onEpoch(c, uid, epoch, parts) } }
                return
            }
            if (activeUid != uid) return
            p.edit().putLong("epoch", epoch).putStringSet("applied", emptySet()).apply()
            ready = true
            version++
        }
        status = "متصل • " + nowText()
        if (epoch != curEpoch) {
            curEpoch = epoch
            attachUpdates(c, uid, epoch)
        }
    }

    private fun attachUpdates(c: Context, uid: String, epoch: Long) {
        updReg?.remove()
        updReg = firestore().collection("users").document(uid).collection("updates")
            .whereEqualTo("uid", uid)
            .addSnapshotListener { snap, _ ->
                if (snap == null || activeUid != uid) return@addSnapshotListener
                val docs = snap.documents.mapNotNull { d -> d.data?.let { m -> Pair(d.id, m) } }
                scope.launch { mutex.withLock { applyUpdates(c, uid, epoch, docs) } }
            }
    }

    private fun applyUpdates(c: Context, uid: String, epoch: Long, docs: List<Pair<String, Map<String, Any>>>) {
        if (epoch != curEpoch || activeUid != uid) return
        val p = prefs(c)
        val applied = HashSet(p.getStringSet("applied", emptySet()) ?: emptySet())
        val fresh = docs.filter { it.first !in applied && (it.second["epoch"] as? Number)?.toLong() == epoch }
            .sortedBy { (it.second["ts"] as? Number)?.toLong() ?: 0L }
        if (fresh.isEmpty()) return
        val bySection = HashMap<String, StringBuilder>()
        for (d in fresh) {
            val s = d.second["section"] as? String ?: continue
            val line = d.second["line"] as? String ?: continue
            bySection.getOrPut(s) { StringBuilder() }.append(line).append('\n')
            applied.add(d.first)
        }
        for ((s, sb) in bySection) {
            if (s in SECTIONS) file(c, s).appendText(sb.toString(), Charsets.UTF_8)
        }
        p.edit().putStringSet("applied", applied).apply()
        status = "آخر تحديث • " + nowText()
        version++
    }

    private suspend fun deleteCollectionDocs(db: FirebaseFirestore, uid: String, subcollection: String) {
        val col = db.collection("users").document(uid).collection(subcollection)
        while (true) {
            val snap = col.limit(300).get().await()
            if (snap.isEmpty) break
            val batch = db.batch()
            snap.documents.forEach { batch.delete(it.reference) }
            batch.commit().await()
            if (snap.size() < 300) break
        }
    }

    /** حذف بيانات المستخدم وملفه التعريفي من Firestore (يتطلب صلاحية المالك). */
    fun deleteUser(c: Context, uid: String, onDone: (Boolean, String?) -> Unit) {
        if (!isAdmin) {
            onDone(false, "هذه العملية مخصصة لحساب المالك فقط")
            return
        }
        val app = c.applicationContext
        scope.launch {
            try {
                val db = firestore()
                deleteCollectionDocs(db, uid, "files")
                deleteCollectionDocs(db, uid, "updates")
                db.collection("users").document(uid).collection("meta").document("state").delete().await()
                try {
                    db.collection("users").document(uid).collection("meta").document("presence").delete().await()
                } catch (_: Exception) { }
                try {
                    db.collection("users").document(uid).collection("meta").document("apps").delete().await()
                } catch (_: Exception) { }
                db.collection("profiles").document(uid).delete().await()
                withContext(Dispatchers.Main) {
                    if (selectedUser?.uid == uid) {
                        stopDataListeners()
                        wipe(app)
                        selectedUser = null
                    }
                    users = users.filterNot { it.uid == uid }
                    onDone(true, null)
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onDone(false, e.message ?: "تعذر حذف المستخدم")
                }
            }
        }
    }
}
