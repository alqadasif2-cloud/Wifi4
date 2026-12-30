package com.backup.viewer

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs

class Rec(val date: String, val kind: String, val a: String, val b: String, val c: String, val d: String = "") {
    val search: String = "$kind $a $b $c $d $date"
}

sealed class UiRow {
    class Head(val t: String) : UiRow()
    class Entry(val r: Rec) : UiRow()
}

object Parser {
    private fun digitsOnly(raw: String): String = raw.filter { it.isDigit() }

    private fun loadContactMap(ctx: android.content.Context): Map<String, String> {
        val map = HashMap<String, String>()
        val f = Engine.file(ctx, CONTACTS)
        if (!f.exists()) return map
        f.useLines(Charsets.UTF_8) { lines ->
            for (l in lines) {
                if (l.isBlank() || l.startsWith("#")) continue
                val p = l.split(" | ", limit = 2)
                if (p.size == 2) {
                    val name = p[0].trim()
                    val num = p[1].trim()
                    if (name.isNotEmpty() && num.isNotEmpty()) {
                        map.putIfAbsent(num.lowercase(Locale.US), name)
                        val d = digitsOnly(num)
                        if (d.isNotEmpty()) {
                            map.putIfAbsent(d, name)
                            if (d.length >= 9) map.putIfAbsent(d.takeLast(9), name)
                            if (d.length >= 8) map.putIfAbsent(d.takeLast(8), name)
                        }
                    }
                }
            }
        }
        return map
    }

    private fun resolveContactName(map: Map<String, String>, addr: String): String {
        val cleanAddr = addr.trim()
        if (cleanAddr.isEmpty()) return ""
        map[cleanAddr.lowercase(Locale.US)]?.let { return it }
        val d = digitsOnly(cleanAddr)
        if (d.isEmpty()) return ""
        return map[d]
            ?: (if (d.length >= 9) map[d.takeLast(9)] else null)
            ?: (if (d.length >= 8) map[d.takeLast(8)] else null)
            ?: ""
    }

    fun load(ctx: android.content.Context, s: String): List<Rec> {
        val f = Engine.file(ctx, s)
        if (!f.exists()) return emptyList()
        val contactMap = if (s == SMS) loadContactMap(ctx) else emptyMap()
        val out = ArrayList<Rec>()
        f.useLines(Charsets.UTF_8) { lines ->
            for (l in lines) {
                if (l.isBlank() || l.startsWith("#")) continue
                when (s) {
                    SMS -> {
                        val p = l.split(" | ", limit = 5)
                        if (p.size >= 5) {
                            val num = p[2].trim()
                            val contactName = p[3].trim().ifEmpty { resolveContactName(contactMap, num) }
                            out.add(Rec(p[0], p[1], num, p[4], contactName))
                        } else if (p.size == 4) {
                            val num = p[2].trim()
                            val contactName = resolveContactName(contactMap, num)
                            out.add(Rec(p[0], p[1], num, p[3], contactName))
                        }
                    }
                    CALLS -> {
                        val p = l.split(" | ", limit = 6)
                        if (p.size >= 5) out.add(Rec(p[0], p[1], p[2], p[3], p[4], if (p.size >= 6) p[5] else ""))
                    }
                    else -> { val p = l.split(" | ", limit = 2); if (p.size == 2) out.add(Rec("", "", p[0], p[1], "")) }
                }
            }
        }
        return if (s == CONTACTS) out.sortedBy { it.a.lowercase() } else out.sortedByDescending { it.date }
    }
}

fun buildRows(list: List<Rec>, section: String): List<UiRow> {
    val out = ArrayList<UiRow>()
    var last = ""
    for (r in list) {
        val key = if (section == CONTACTS) r.a.take(1).uppercase().ifEmpty { "#" } else r.date.take(10)
        if (key != last) { out.add(UiRow.Head(key)); last = key }
        out.add(UiRow.Entry(r))
    }
    return out
}

fun dayLabel(key: String): String {
    val f = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    val now = Date()
    val today = f.format(now)
    val yest = f.format(Date(now.time - 86_400_000L))
    return when (key) { today -> "اليوم  •  $key"; yest -> "أمس  •  $key"; else -> key }
}

fun kindColor(k: String): Color = when (k) {
    "واردة" -> Color(0xFF16A34A)
    "صادرة", "مرسلة" -> Color(0xFF2563EB)
    "فائتة" -> Color(0xFFDC2626)
    "مرفوضة" -> Color(0xFFEA580C)
    else -> Color(0xFF6B7280)
}

fun timeOf(date: String): String = if (date.length >= 19) date.substring(11, 19) else ""

fun durText(s: String): String {
    val n = s.removeSuffix("ث").trim().toLongOrNull() ?: return s
    if (n <= 0L) return "0 ث"
    val h = n / 3600L
    val m = (n % 3600L) / 60L
    val sec = n % 60L
    return buildString {
        if (h > 0L) append("${h} س ")
        if (m > 0L) append("${m} د ")
        if (sec > 0L || (h == 0L && m == 0L)) append("${sec} ث")
    }.trim()
}

@Composable
fun CardBox(content: @Composable ColumnScope.() -> Unit) {
    Card(
        Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) { Column(Modifier.padding(14.dp), content = content) }
}

@Composable
fun Chip(text: String, color: Color) {
    Box(Modifier.clip(RoundedCornerShape(50)).background(color.copy(alpha = 0.12f)).padding(horizontal = 9.dp, vertical = 2.dp)) {
        Text(text, color = color, fontSize = 11.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
fun Avatar(text: String, color: Color) {
    Box(Modifier.size(42.dp).clip(CircleShape).background(color.copy(alpha = 0.14f)), contentAlignment = Alignment.Center) {
        Text(text, color = color, fontSize = 18.sp, fontWeight = FontWeight.Bold)
    }
}

data class SmsThread(
    val key: String,
    val title: String,
    val phoneNumber: String,
    val isSavedContact: Boolean,
    val messages: List<Rec>, // sorted ascending (oldest -> newest)
    val lastMessage: Rec,
    val avatarColor: Color
)

private val THREAD_AVATAR_COLORS = listOf(
    Color(0xFF2563EB),
    Color(0xFF7C3AED),
    Color(0xFF059669),
    Color(0xFF0284C7),
    Color(0xFFD97706),
    Color(0xFF4F46E5),
    Color(0xFF0D9488)
)

private fun threadColorFor(key: String): Color =
    THREAD_AVATAR_COLORS[abs(key.hashCode()) % THREAD_AVATAR_COLORS.size]

private fun threadKeyForAddress(raw: String): String {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return "txt:unknown"
    val digits = trimmed.filter { it.isDigit() }
    return when {
        digits.length >= 9 -> "num:${digits.takeLast(9)}"
        digits.length >= 7 -> "num:${digits.takeLast(7)}"
        digits.isNotEmpty() -> "num:$digits"
        else -> "txt:${trimmed.lowercase(Locale.US)}"
    }
}

private fun isOutgoingSms(kind: String): Boolean {
    val k = kind.trim()
    return k == "مرسلة" || k == "صادرة"
}

private fun shortDateOrTime(date: String): String {
    if (date.length >= 16) {
        val key = date.take(10)
        val f = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val now = Date()
        val today = f.format(now)
        val yest = f.format(Date(now.time - 86_400_000L))
        return when (key) {
            today -> date.substring(11, 16)
            yest -> "أمس"
            else -> key
        }
    }
    return date
}

private fun shortClock(date: String): String =
    if (date.length >= 16) date.substring(11, 16) else timeOf(date)

private fun buildHighlightedText(
    text: String,
    query: String,
    isActiveMatch: Boolean
): AnnotatedString {
    val q = query.trim()
    if (q.isEmpty()) return AnnotatedString(text)
    val bg = if (isActiveMatch) Color(0xFFFCD34D) else Color(0xFFFDE68A)
    return buildAnnotatedString {
        append(text)
        var startIndex = 0
        while (startIndex < text.length) {
            val found = text.indexOf(q, startIndex = startIndex, ignoreCase = true)
            if (found < 0) break
            addStyle(
                SpanStyle(
                    background = bg,
                    color = Color(0xFF0F172A),
                    fontWeight = if (isActiveMatch) FontWeight.Bold else FontWeight.SemiBold
                ),
                found,
                found + q.length
            )
            startIndex = found + q.length
        }
    }
}

private fun groupSmsThreads(recs: List<Rec>): List<SmsThread> {
    val buckets = LinkedHashMap<String, MutableList<Rec>>()
    for (r in recs) {
        val key = threadKeyForAddress(r.a.ifBlank { r.c })
        buckets.getOrPut(key) { ArrayList() }.add(r)
    }
    val threads = ArrayList<SmsThread>(buckets.size)
    for ((key, list) in buckets) {
        val sorted = list.sortedBy { it.date }
        var bestName = ""
        var bestNumber = ""
        for (m in sorted) {
            val n = m.c.trim()
            if (n.isNotEmpty() && bestName.isEmpty()) bestName = n
            val addr = m.a.trim()
            if (addr.isNotEmpty() && (bestNumber.isEmpty() || (addr.startsWith("+") && !bestNumber.startsWith("+")))) {
                bestNumber = addr
            }
        }
        val title = bestName.ifEmpty { bestNumber.ifEmpty { "رقم غير معروف" } }
        threads.add(
            SmsThread(
                key = key,
                title = title,
                phoneNumber = bestNumber,
                isSavedContact = bestName.isNotEmpty() && bestName != bestNumber,
                messages = sorted,
                lastMessage = sorted.last(),
                avatarColor = threadColorFor(key)
            )
        )
    }
    return threads.sortedByDescending { it.lastMessage.date }
}

private sealed class ChatRow {
    class DayHead(val label: String) : ChatRow()
    class Msg(val msgIndex: Int, val r: Rec) : ChatRow()
}

@Composable
fun SmsSection() {
    val ctx = LocalContext.current
    val ver = Engine.version
    var selectedThreadKey by remember { mutableStateOf<String?>(null) }
    var listQuery by remember { mutableStateOf("") }
    var chatQuery by remember { mutableStateOf("") }
    var chatMatchIdx by remember { mutableIntStateOf(0) }

    val recs by produceState(emptyList<Rec>(), ver) {
        value = withContext(Dispatchers.IO) { Parser.load(ctx, SMS) }
    }
    val threads = remember(recs) { groupSmsThreads(recs) }
    val activeThread = remember(threads, selectedThreadKey) {
        selectedThreadKey?.let { key -> threads.firstOrNull { it.key == key } }
    }

    if (activeThread != null) {
        SmsConversationView(
            thread = activeThread,
            query = chatQuery,
            onQueryChange = {
                chatQuery = it
                chatMatchIdx = 0
            },
            matchIdx = chatMatchIdx,
            onMatchIdxChange = { chatMatchIdx = it },
            onBack = {
                selectedThreadKey = null
                chatQuery = ""
                chatMatchIdx = 0
            }
        )
        return
    }

    val q = listQuery.trim()
    val filteredThreads = remember(threads, q) {
        if (q.isEmpty()) {
            threads.map { Triple(it, 0, it.lastMessage.b) }
        } else {
            threads.mapNotNull { t ->
                val headerHit = t.title.contains(q, ignoreCase = true) ||
                    t.phoneNumber.contains(q, ignoreCase = true)
                val matchingMsgs = t.messages.filter { it.b.contains(q, ignoreCase = true) }
                if (headerHit || matchingMsgs.isNotEmpty()) {
                    val snippet = matchingMsgs.lastOrNull()?.b ?: t.lastMessage.b
                    Triple(t, matchingMsgs.size, snippet)
                } else null
            }
        }
    }

    val saver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/plain")) { uri ->
        if (uri != null) {
            val ok = try {
                ctx.contentResolver.openOutputStream(uri)?.use { o ->
                    Engine.file(ctx, SMS).inputStream().use { it.copyTo(o) }
                }
                true
            } catch (_: Exception) {
                false
            }
            Toast.makeText(ctx, if (ok) "تم حفظ الملف" else "تعذر الحفظ", Toast.LENGTH_SHORT).show()
        }
    }

    Column(Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = listQuery,
            onValueChange = { listQuery = it },
            singleLine = true,
            placeholder = { Text("بحث في المحادثات والرسائل") },
            trailingIcon = {
                if (listQuery.isNotEmpty()) {
                    TextButton(onClick = { listQuery = "" }) { Text("×", fontSize = 18.sp) }
                }
            },
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().padding(12.dp, 10.dp, 12.dp, 2.dp)
        )
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("${filteredThreads.size} محادثة", Modifier.weight(1f), fontSize = 13.sp, color = Color.Gray)
            TextButton(onClick = { saver.launch("sms.txt") }, enabled = Engine.ready) { Text("حفظ كملف TXT") }
        }
        if (!Engine.errorMsg.isNullOrBlank()) {
            Card(
                Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp),
                shape = RoundedCornerShape(12.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2))
            ) {
                Text(Engine.errorMsg!!, Modifier.padding(12.dp), fontSize = 12.sp, color = Color(0xFFB91C1C), lineHeight = 18.sp)
            }
        }
        if (!Engine.ready) {
            EmptyBox("متصل بحسابك • بانتظار النسخة الأولى من التطبيق 11...")
        } else if (filteredThreads.isEmpty()) {
            EmptyBox(if (threads.isEmpty()) "لا توجد رسائل بعد" else "لا توجد محادثات مطابقة للبحث")
        } else {
            LazyColumn(
                Modifier.fillMaxSize(),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(filteredThreads, key = { it.first.key }) { (thread, matchCount, snippet) ->
                    val lastIsOut = isOutgoingSms(thread.lastMessage.kind)
                    Card(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .clickable {
                                selectedThreadKey = thread.key
                                if (q.isNotEmpty() && matchCount > 0) {
                                    chatQuery = q
                                    chatMatchIdx = 0
                                } else {
                                    chatQuery = ""
                                    chatMatchIdx = 0
                                }
                            },
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                    ) {
                        Row(
                            Modifier.fillMaxWidth().padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                Modifier
                                    .size(44.dp)
                                    .clip(CircleShape)
                                    .background(thread.avatarColor),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    thread.title.take(1).uppercase().ifEmpty { "#" },
                                    color = Color.White,
                                    fontSize = 17.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        buildHighlightedText(thread.title, q, false),
                                        modifier = Modifier.weight(1f),
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 15.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Text(
                                        shortDateOrTime(thread.lastMessage.date),
                                        fontSize = 11.sp,
                                        color = Color(0xFF94A3B8)
                                    )
                                }
                                Spacer(Modifier.height(3.dp))
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    val previewPrefix = if (q.isEmpty() && lastIsOut) "أنت: " else ""
                                    Text(
                                        buildHighlightedText(previewPrefix + snippet, q, false),
                                        modifier = Modifier.weight(1f),
                                        fontSize = 12.sp,
                                        color = Color(0xFF475569),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Box(
                                        Modifier
                                            .clip(RoundedCornerShape(50))
                                            .background(Color(0xFFF1F5F9))
                                            .padding(horizontal = 7.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            if (matchCount > 0) "$matchCount تطابق" else "${thread.messages.size}",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = Color(0xFF475569)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SmsConversationView(
    thread: SmsThread,
    query: String,
    onQueryChange: (String) -> Unit,
    matchIdx: Int,
    onMatchIdxChange: (Int) -> Unit,
    onBack: () -> Unit
) {
    val chatRows = remember(thread.messages) {
        val out = ArrayList<ChatRow>()
        var lastDay = ""
        thread.messages.forEachIndexed { idx, m ->
            val day = m.date.take(10)
            if (day.isNotEmpty() && day != lastDay) {
                out.add(ChatRow.DayHead(dayLabel(day)))
                lastDay = day
            }
            out.add(ChatRow.Msg(idx, m))
        }
        out
    }

    val q = query.trim()
    val matchMsgIndices = remember(thread.messages, q) {
        if (q.isEmpty()) emptyList()
        else thread.messages.mapIndexedNotNull { idx, m ->
            if (m.b.contains(q, ignoreCase = true) || m.date.contains(q, ignoreCase = true)) idx else null
        }
    }
    val rowIndexByMsgIndex = remember(chatRows) {
        val map = HashMap<Int, Int>()
        chatRows.forEachIndexed { rowIdx, row ->
            if (row is ChatRow.Msg) map[row.msgIndex] = rowIdx
        }
        map
    }

    val listState = rememberLazyListState()

    LaunchedEffect(thread.key, chatRows.size) {
        if (chatRows.isNotEmpty() && q.isEmpty()) {
            listState.scrollToItem(chatRows.lastIndex)
        }
    }

    LaunchedEffect(matchMsgIndices, matchIdx) {
        if (matchMsgIndices.isNotEmpty()) {
            val safeIdx = matchIdx.coerceIn(0, matchMsgIndices.lastIndex)
            val msgIndex = matchMsgIndices[safeIdx]
            rowIndexByMsgIndex[msgIndex]?.let { rowIdx ->
                listState.animateScrollToItem(rowIdx)
            }
        }
    }

    Column(Modifier.fillMaxSize().background(Color(0xFFECEFF4))) {
        // Chat Header
        Surface(color = Color.White, shadowElevation = 2.dp) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = onBack, contentPadding = PaddingValues(horizontal = 8.dp)) {
                    Text("→", fontSize = 18.sp, color = Color(0xFF334155))
                }
                Box(
                    Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(thread.avatarColor),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        thread.title.take(1).uppercase().ifEmpty { "#" },
                        color = Color.White,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        thread.title,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (thread.isSavedContact && thread.phoneNumber.isNotBlank()) {
                        Text(thread.phoneNumber, fontSize = 11.sp, color = Color(0xFF64748B))
                    } else {
                        Text("${thread.messages.size} رسالة", fontSize = 11.sp, color = Color(0xFF64748B))
                    }
                }
                Box(
                    Modifier
                        .padding(end = 6.dp)
                        .clip(RoundedCornerShape(50))
                        .background(Color(0xFFF1F5F9))
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text("${thread.messages.size}", fontSize = 11.sp, color = Color(0xFF475569))
                }
            }
        }

        // In-Conversation Search Bar
        Surface(color = Color(0xFFFAFBFC), shadowElevation = 1.dp) {
            Column(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp)) {
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    OutlinedTextField(
                        value = query,
                        onValueChange = onQueryChange,
                        singleLine = true,
                        placeholder = { Text("بحث داخل هذه المحادثة...", fontSize = 12.sp) },
                        trailingIcon = {
                            if (query.isNotEmpty()) {
                                TextButton(onClick = { onQueryChange("") }) { Text("×", fontSize = 16.sp) }
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    )
                    if (q.isNotEmpty()) {
                        Text(
                            if (matchMsgIndices.isNotEmpty()) "${matchIdx.coerceIn(0, matchMsgIndices.lastIndex) + 1}/${matchMsgIndices.size}" else "0",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFF475569)
                        )
                        OutlinedButton(
                            onClick = {
                                if (matchMsgIndices.isNotEmpty()) {
                                    onMatchIdxChange(if (matchIdx <= 0) matchMsgIndices.lastIndex else matchIdx - 1)
                                }
                            },
                            enabled = matchMsgIndices.isNotEmpty(),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                            shape = RoundedCornerShape(8.dp)
                        ) { Text("▲", fontSize = 11.sp) }
                        OutlinedButton(
                            onClick = {
                                if (matchMsgIndices.isNotEmpty()) {
                                    onMatchIdxChange((matchIdx + 1) % matchMsgIndices.size)
                                }
                            },
                            enabled = matchMsgIndices.isNotEmpty(),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                            shape = RoundedCornerShape(8.dp)
                        ) { Text("▼", fontSize = 11.sp) }
                    }
                }
                if (q.isNotEmpty() && matchMsgIndices.isEmpty()) {
                    Spacer(Modifier.height(4.dp))
                    Text("لا توجد رسالة مطابقة داخل هذه المحادثة", fontSize = 11.sp, color = Color(0xFFB45309))
                }
            }
        }

        // Messages Stream
        LazyColumn(
            state = listState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(chatRows) { row ->
                when (row) {
                    is ChatRow.DayHead -> {
                        Box(Modifier.fillMaxWidth().padding(vertical = 4.dp), contentAlignment = Alignment.Center) {
                            Box(
                                Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(Color.White.copy(alpha = 0.92f))
                                    .padding(horizontal = 10.dp, vertical = 3.dp)
                            ) {
                                Text(row.label, fontSize = 11.sp, color = Color(0xFF475569), fontWeight = FontWeight.Medium)
                            }
                        }
                    }
                    is ChatRow.Msg -> {
                        val outgoing = isOutgoingSms(row.r.kind)
                        val matchPos = matchMsgIndices.indexOf(row.msgIndex)
                        val isMatched = matchPos >= 0
                        val isActiveMatch = isMatched && matchPos == matchIdx.coerceIn(0, (matchMsgIndices.size - 1).coerceAtLeast(0))
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = if (outgoing) Arrangement.Start else Arrangement.End
                        ) {
                            val bubbleBg = if (outgoing) Color(0xFF2563EB) else Color.White
                            val textColor = if (outgoing) Color.White else Color(0xFF0F172A)
                            val timeColor = if (outgoing) Color(0xFFDBEAFE) else Color(0xFF64748B)
                            val shape = if (outgoing) {
                                RoundedCornerShape(topStart = 16.dp, topEnd = 4.dp, bottomEnd = 16.dp, bottomStart = 16.dp)
                            } else {
                                RoundedCornerShape(topStart = 4.dp, topEnd = 16.dp, bottomEnd = 16.dp, bottomStart = 16.dp)
                            }
                            Surface(
                                shape = shape,
                                color = bubbleBg,
                                shadowElevation = if (isActiveMatch) 4.dp else 1.dp,
                                border = when {
                                    isActiveMatch -> androidx.compose.foundation.BorderStroke(2.dp, Color(0xFFF59E0B))
                                    isMatched -> androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFFCD34D))
                                    else -> null
                                },
                                modifier = Modifier.widthIn(max = 290.dp)
                            ) {
                                Column(Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
                                    Text(
                                        buildHighlightedText(row.r.b, q, isActiveMatch),
                                        color = textColor,
                                        fontSize = 14.sp,
                                        lineHeight = 20.sp
                                    )
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        if (outgoing) "${shortClock(row.r.date)}  ✓✓" else shortClock(row.r.date),
                                        color = timeColor,
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SmsCard(r: Rec) {
    val number = r.a.trim()
    val contactName = r.c.trim()
    val title = contactName.ifEmpty { number.ifEmpty { "رقم غير معروف" } }
    val showNumberSub = contactName.isNotEmpty() && number.isNotEmpty() && number != contactName

    CardBox {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                if (showNumberSub) {
                    Text(number, fontSize = 12.sp, color = Color.Gray)
                }
            }
            Text(timeOf(r.date), fontSize = 12.sp, color = Color.Gray)
        }
        Spacer(Modifier.height(4.dp))
        Chip(r.kind, kindColor(r.kind))
        Spacer(Modifier.height(6.dp))
        Text(r.b, fontSize = 14.sp, lineHeight = 21.sp)
    }
}

@Composable
fun CallCard(r: Rec) {
    val col = kindColor(r.kind)
    val sym = when (r.kind) { "واردة" -> "↙"; "صادرة" -> "↗"; "فائتة" -> "✕"; "مرفوضة" -> "⊘"; else -> "•" }
    var expanded by remember { mutableStateOf(false) }
    val summaryDetails = r.d.ifBlank { "مدة المكالمة: ${durText(r.c)} • الوقت: ${timeOf(r.date)}" }

    Card(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable { expanded = !expanded },
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Avatar(sym, col)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(if (r.b.isBlank()) r.a else r.b, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    if (r.b.isNotBlank()) Text(r.a, fontSize = 12.sp, color = Color.Gray)
                    Spacer(Modifier.height(4.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Chip(r.kind, col)
                        Chip("المدة: ${durText(r.c)}", Color(0xFF475569))
                    }
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(timeOf(r.date), fontSize = 12.sp, color = Color.Gray)
                    Text(if (expanded) "إخفاء ▲" else "التفاصيل ▼", fontSize = 11.sp, color = Color(0xFF2563EB))
                }
            }
            Spacer(Modifier.height(8.dp))
            Text(summaryDetails, fontSize = 12.sp, color = Color(0xFF475569), lineHeight = 18.sp)
            if (expanded) {
                Spacer(Modifier.height(8.dp))
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xFFF8FAFC))
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text("التاريخ والوقت: ${r.date}", fontSize = 12.sp, color = Color(0xFF334155))
                    Text("نوع المكالمة: ${r.kind}", fontSize = 12.sp, color = Color(0xFF334155))
                    Text("مدة المكالمة: ${durText(r.c)} (${r.c})", fontSize = 12.sp, color = Color(0xFF334155))
                    Text("الرقم: ${r.a}", fontSize = 12.sp, color = Color(0xFF334155))
                    if (r.d.isNotBlank()) {
                        Text("تفاصيل إضافية: ${r.d}", fontSize = 12.sp, color = Color(0xFF334155), lineHeight = 18.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun ContactCard(r: Rec) {
    CardBox {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Avatar(r.a.take(1).uppercase().ifEmpty { "#" }, Color(0xFF7C3AED))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(r.a, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text(r.b, fontSize = 13.sp, color = Color.Gray)
            }
        }
    }
}

@Composable
fun EmptyBox(msg: String) {
    Box(Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
        Text(msg, textAlign = TextAlign.Center, color = Color.Gray, lineHeight = 24.sp)
    }
}

@Composable
fun Section(section: String, title: String) {
    val ctx = LocalContext.current
    val ver = Engine.version
    var query by remember(section) { mutableStateOf("") }
    val recs by produceState(emptyList<Rec>(), section, ver) {
        value = withContext(Dispatchers.IO) { Parser.load(ctx, section) }
    }
    val q = query.trim()
    val filtered = remember(recs, q) { if (q.isEmpty()) recs else recs.filter { it.search.contains(q, ignoreCase = true) } }
    val rows = remember(filtered, section) { buildRows(filtered, section) }
    val saver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/plain")) { uri ->
        if (uri != null) {
            val ok = try {
                ctx.contentResolver.openOutputStream(uri)?.use { o -> Engine.file(ctx, section).inputStream().use { it.copyTo(o) } }
                true
            } catch (e: Exception) { false }
            Toast.makeText(ctx, if (ok) "تم حفظ الملف" else "تعذر الحفظ", Toast.LENGTH_SHORT).show()
        }
    }

    Column(Modifier.fillMaxSize()) {
        OutlinedTextField(
            query, { query = it }, singleLine = true,
            placeholder = { Text("بحث في $title") },
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().padding(12.dp, 10.dp, 12.dp, 2.dp)
        )
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("${filtered.size} عنصر", Modifier.weight(1f), fontSize = 13.sp, color = Color.Gray)
            TextButton(onClick = { saver.launch("$section.txt") }, enabled = Engine.ready) { Text("حفظ كملف TXT") }
        }
        if (!Engine.errorMsg.isNullOrBlank()) {
            Card(
                Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp),
                shape = RoundedCornerShape(12.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2))
            ) {
                Text(Engine.errorMsg!!, Modifier.padding(12.dp), fontSize = 12.sp, color = Color(0xFFB91C1C), lineHeight = 18.sp)
            }
        }
        if (!Engine.ready) {
            EmptyBox("متصل بحسابك • بانتظار النسخة الأولى من التطبيق 11...")
        } else if (rows.isEmpty()) {
            EmptyBox("لا توجد بيانات")
        } else {
            LazyColumn(
                Modifier.fillMaxSize(),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(rows) { row ->
                    when (row) {
                        is UiRow.Head -> Text(
                            if (section == CONTACTS) row.t else dayLabel(row.t),
                            Modifier.padding(top = 6.dp, start = 4.dp),
                            fontWeight = FontWeight.Bold, fontSize = 13.sp, color = Color(0xFF475569)
                        )
                        is UiRow.Entry -> when (section) {
                            SMS -> SmsCard(row.r)
                            CALLS -> CallCard(row.r)
                            else -> ContactCard(row.r)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AppsSection() {
    val ctx = LocalContext.current
    var query by remember { mutableStateOf("") }
    val apps = Engine.appsList
    val q = query.trim()
    val filtered = remember(apps, q) {
        if (q.isEmpty()) apps
        else apps.filter {
            it.name.contains(q, ignoreCase = true) ||
                it.packageName.contains(q, ignoreCase = true)
        }
    }
    val saver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/plain")) { uri ->
        if (uri != null) {
            val content = apps.joinToString("\n") { a ->
                if (a.packageName.isNotBlank()) "${a.name} | ${a.packageName}" else a.name
            } + "\n"
            val ok = try {
                ctx.contentResolver.openOutputStream(uri)?.use { o ->
                    o.write(content.toByteArray(Charsets.UTF_8))
                }
                true
            } catch (_: Exception) {
                false
            }
            Toast.makeText(ctx, if (ok) "تم حفظ قائمة التطبيقات" else "تعذر الحفظ", Toast.LENGTH_SHORT).show()
        }
    }

    Column(Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            singleLine = true,
            placeholder = { Text("بحث في التطبيقات المثبتة") },
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().padding(12.dp, 10.dp, 12.dp, 2.dp)
        )
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            val updated = if (Engine.appsUpdatedAtMs > 0L) " • ${Engine.formatLastSeen(Engine.appsUpdatedAtMs)}" else ""
            Text("${filtered.size} تطبيق$updated", Modifier.weight(1f), fontSize = 13.sp, color = Color.Gray)
            TextButton(onClick = { saver.launch("apps.txt") }, enabled = apps.isNotEmpty()) {
                Text("حفظ كملف TXT")
            }
        }
        if (filtered.isEmpty()) {
            EmptyBox(
                if (apps.isEmpty()) "بانتظار مزامنة أسماء التطبيقات المثبتة من التطبيق 11..."
                else "لا توجد تطبيقات مطابقة للبحث"
            )
        } else {
            LazyColumn(
                Modifier.fillMaxSize(),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(filtered) { appItem ->
                    CardBox {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Avatar(appItem.name.take(1).uppercase().ifEmpty { "A" }, Color(0xFF2563EB))
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text(appItem.name, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                if (appItem.packageName.isNotBlank()) {
                                    Text(appItem.packageName, fontSize = 12.sp, color = Color.Gray)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

