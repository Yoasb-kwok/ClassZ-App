import { useMemo, useState, type ReactNode } from "react"
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType } from "react-native"
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context"
import Feather from "@expo/vector-icons/Feather"
import { CoachScheduleContext, MonthCalendar, type CoachClass } from "./coach-schedule-screens"
import { FONT } from "./typography"

export type NewSession = { title: string; coachId: string; date: string; from: string; to: string }
type Coach = { id: string; name: string; photo: ImageSourcePropType; photoRatio?: number }
type Repeat = "custom" | "daily" | "weekly"
type Lesson = { date: Date; from: number; to: number }

const INK = "#222222", MUTED = "#8A8A8A", LINE = "#DDDDDD", RED = "#E5484D", TEAL = "#0ABAB5"
const CENTRE_LOGO = require("../assets/figma/coach/schedule/host-centre.jpg")
const LANGUAGES = ["Cantonese", "English", "Mandarin", "Japanese", "Korean", "French"]
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"]
const TIMES = Array.from({ length: 31 }, (_, i) => 7 * 60 + i * 30)
const EMPTY = new Set<string>()

const pad = (n: number) => String(n).padStart(2, "0")
const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const hhmm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
const clock = (m: number, space = true) => `${Math.floor(m / 60) % 12 || 12}:${pad(m % 60)}${space ? " " : ""}${m < 720 ? "AM" : "PM"}`
const dayLabel = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${WEEKDAYS[d.getDay()]}`
const shortDay = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}`
const fullDay = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
function duration(from: number, to: number) {
  const mins = to - from
  if (mins < 60) return `${mins} mins`
  const hours = mins / 60
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} hour${hours === 1 ? "" : "s"}`
}

export function Page({ title, onBack, children, footer }: { title: string; onBack: () => void; children: ReactNode; footer?: ReactNode }) {
  return <SafeAreaView style={s.page} edges={["top", "bottom"]}>
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" style={s.back} onPress={onBack}><Feather name="arrow-left" size={18} color="#999" /></Pressable><Text style={s.headerTitle}>{title}</Text><View style={s.back0} /></View>
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>{children}</ScrollView>
      {footer && <View style={s.footer}>{footer}</View>}
    </KeyboardAvoidingView>
  </SafeAreaView>
}
function Black({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={s.black}><Text style={s.blackText}>{label}</Text></Pressable>
}
function Options({ title, values, selected, onSelect, onClose }: { title: string; values: string[]; selected?: string; onSelect: (value: string) => void; onClose: () => void }) {
  return <Modal transparent visible animationType="fade" onRequestClose={onClose}><Pressable style={s.shade} onPress={onClose}><Pressable style={s.sheet}>
    <Text style={s.sheetTitle}>{title}</Text>
    <ScrollView style={{ maxHeight: 360 }}>{values.map(value => <Pressable key={value} accessibilityRole="button" style={s.option} onPress={() => { onSelect(value); onClose() }}><Text style={s.optionText}>{value}</Text>{value === selected && <Feather name="check" size={14} color={INK} />}</Pressable>)}</ScrollView>
  </Pressable></Pressable></Modal>
}
function LessonList({ lessons }: { lessons: Lesson[] }) {
  return <View style={s.lessonList}><Text style={s.lessonHead}>Lesson dates</Text>{lessons.map((l, i) => <View key={`${dateKey(l.date)}-${l.from}`} style={s.lessonRow}>
    <Text style={s.lessonNo}>{i + 1}</Text><Text style={s.lessonDot}>·</Text>
    <View><Text style={s.lessonDate}>{dayLabel(l.date)}</Text><Text style={s.lessonTime}>{clock(l.from, false)} - {clock(l.to, false)} <Text style={s.lessonDur}>({duration(l.from, l.to)})</Text></Text></View>
  </View>)}</View>
}
function Summary({ lessons, open, onToggle }: { lessons: Lesson[]; open: boolean; onToggle: () => void }) {
  if (!lessons.length) return null
  return <View>
    <Text style={s.summary}><Text style={s.summaryStrong}>{lessons.length} lesson{lessons.length === 1 ? "" : "s"}</Text> · {shortDay(lessons[0].date)}{lessons.length > 1 ? ` – ${shortDay(lessons[lessons.length - 1].date)}` : ""}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={open ? "Hide full dates" : "Show full dates"} onPress={onToggle} style={s.toggle}><Text style={s.toggleText}>{open ? "Hide full dates" : "Show full dates"}</Text><Feather name={open ? "chevron-up" : "chevron-down"} size={12} color="#555" /></Pressable>
    {open && <LessonList lessons={lessons} />}
  </View>
}

export function AddScheduleFlow({ program, coach, centreName, defaultDate, onClose, onSave }: { program: CoachClass; coach: Coach; centreName: string; defaultDate: Date; onClose: () => void; onSave: (sessions: NewSession[]) => void }) {
  const [step, setStep] = useState<"form" | "address" | "confirm">("form")
  const [address, setAddress] = useState({ line1: program.location || centreName, line2: "" })
  const [addressDraft, setAddressDraft] = useState(address)
  const [languages, setLanguages] = useState<string[]>(program.language ? [program.language] : ["Cantonese"])
  const [students, setStudents] = useState("")
  const [count, setCount] = useState("")
  const [date, setDate] = useState<Date | null>(null)
  const [calendarMonth, setCalendarMonth] = useState(new Date(defaultDate.getFullYear(), defaultDate.getMonth(), 1))
  const [repeat, setRepeat] = useState<Repeat | null>(null)
  const [weekdays, setWeekdays] = useState<number[]>([])
  const [from, setFrom] = useState<number | null>(null)
  const [to, setTo] = useState<number | null>(null)
  const [custom, setCustom] = useState<Lesson[]>([])
  const [price, setPrice] = useState(program.price != null ? String(program.price) : "")
  const [joinAnytime, setJoinAnytime] = useState(false)
  const [showDates, setShowDates] = useState(true)
  const [confirmDates, setConfirmDates] = useState(true)
  const [open, setOpen] = useState<"date" | "repeat" | "from" | "to" | "language" | null>(null)
  const [error, setError] = useState("")
  const total = Math.max(0, Math.floor(Number(count) || 0))

  const lessons = useMemo<Lesson[]>(() => {
    if (repeat === "custom") return [...custom].sort((a, b) => a.date.getTime() - b.date.getTime() || a.from - b.from)
    if (!date || from == null || to == null || !total || !repeat) return []
    if (repeat === "daily") return Array.from({ length: total }, (_, i) => ({ date: addDays(date, i), from, to }))
    const days = weekdays.length ? weekdays : [date.getDay()]
    const out: Lesson[] = []
    for (let i = 0; out.length < total && i < 366 * 2; i++) { const d = addDays(date, i); if (days.includes(d.getDay())) out.push({ date: d, from, to }) }
    return out
  }, [repeat, custom, date, from, to, total, weekdays])

  const addCustom = () => {
    setError("")
    if (!date || from == null || to == null) return setError("Choose a date and time first.")
    if (to <= from) return setError("The end time must be after the start time.")
    if (total && custom.length >= total) return setError(`This program has ${total} lessons.`)
    if (custom.some(l => dateKey(l.date) === dateKey(date) && from < l.to && to > l.from)) return setError("This lesson overlaps another lesson date.")
    setCustom(old => [...old, { date, from, to }]); setDate(null); setFrom(null); setTo(null)
  }
  const next = () => {
    setError("")
    if (!(Number(students) > 0)) return setError("Enter the number of students.")
    if (!total) return setError("Enter the number of classes.")
    if (!repeat) return setError("Choose how the lessons repeat.")
    if (repeat !== "custom" && (from == null || to == null || to <= from)) return setError("Choose a start and end time.")
    if (lessons.length !== total) return setError(`Add ${total - lessons.length} more lesson date${total - lessons.length === 1 ? "" : "s"}.`)
    if (!(Number(price) >= 0) || price.trim() === "") return setError("Enter the program price.")
    setStep("confirm")
  }
  const save = () => {
    setError("")
    try { onSave(lessons.map(l => ({ title: program.title, coachId: coach.id, date: dateKey(l.date), from: hhmm(l.from), to: hhmm(l.to) }))) }
    catch (e) { setError(e instanceof Error ? e.message : "Could not add this schedule.") }
  }

  let body: ReactNode
  if (step === "address") body = <Page title="Address" onBack={() => setStep("form")} footer={<Black label="Confirm" onPress={() => { setAddress(addressDraft); setStep("form") }} />}>
    <View style={s.box}><Text style={s.label}>Address line 1</Text><View style={s.inline}><TextInput accessibilityLabel="Address line 1" value={addressDraft.line1} onChangeText={line1 => setAddressDraft(old => ({ ...old, line1 }))} style={[s.input, s.flex]} /><Feather name="crosshair" size={16} color="#999" /></View></View>
    <View style={s.box}><Text style={s.label}>Address line 2</Text><TextInput accessibilityLabel="Address line 2" value={addressDraft.line2} onChangeText={line2 => setAddressDraft(old => ({ ...old, line2 }))} style={s.input} /></View>
    <View style={s.map}><Feather name="map-pin" size={30} color={RED} /><Text style={s.mapText}>{[addressDraft.line1, addressDraft.line2].filter(Boolean).join(", ")}</Text></View>
  </Page>
  else if (step === "confirm") {
    const first = lessons[0]
    body = <Page title="Confirmation" onBack={() => setStep("form")} footer={<Black label="Add to Schedule" onPress={save} />}>
      <View style={s.card}>
        <View style={s.inline}><View style={s.ring} /><Text style={s.cardMeta}>{clock(first.from, false)}-{clock(first.to, false)} · {shortDay(first.date)}</Text></View>
        <View style={s.classRow}>
          <View style={s.classPhoto}><Image source={program.image} style={s.fill} resizeMode="cover" /></View>
          <View style={[s.flex, { gap: 5 }]}>
            <Text style={s.classTitle}>{program.title}</Text>
            <View style={s.inline}><Text style={s.classSub}>Lesson 1 of {lessons.length}</Text><Feather name="users" size={12} color={INK} /><Text style={s.classSub}>{students}</Text></View>
            <View style={s.inline}><Feather name="globe" size={11} color="#555" /><Text style={s.classMeta}>{languages.join(", ")}</Text></View>
            <View style={s.inline}><Feather name="map-pin" size={11} color="#555" /><Text style={[s.classMeta, s.flex]}>{[address.line1, address.line2].filter(Boolean).join(", ")}</Text></View>
          </View>
        </View>
        <Text style={s.price}><Text style={s.priceValue}>${Number(price).toLocaleString("en-HK")}</Text> whole program</Text>
        <Summary lessons={lessons} open={confirmDates} onToggle={() => setConfirmDates(v => !v)} />
      </View>
      <View style={s.rule} />
      <Text style={s.section}>Hosted by</Text>
      <View style={s.host}><Image source={CENTRE_LOGO} style={s.hostPhoto} /><Text style={[s.hostName, s.flex]}>{centreName}</Text><Text style={s.rating}>★ {program.rating != null ? program.rating.toFixed(2) : "—"}</Text></View>
      <View style={s.host}><View style={s.hostPhoto}>{coach.photoRatio ? <Image source={coach.photo} resizeMode="stretch" style={[s.fill, { height: 40 * coach.photoRatio }]} /> : <Image source={coach.photo} style={s.fill} resizeMode="cover" />}</View><View><Text style={s.hostName}>{coach.name}</Text><Text style={s.hostRole}>Program Coach</Text></View></View>
      <View style={s.rule} />
      <View style={{ gap: 4 }}><Text style={s.noteLabel}>Special note:</Text><Text style={s.noteText}>{program.sen ? "Special note: SEN-friendly" : "No special note"}</Text></View>
      <View style={s.rule} />
      <View style={{ gap: 6 }}>
        <Text style={s.noteLabel}>By proceeding, you acknowledged that</Text>
        {["You have responsibility to coach the class on time with quality service", "Missed class may be subject to a service charge", ...(joinAnytime ? ["Students are be able join at any point during the course. If student joining mid-course, the student only pays for the remaining classes (e.g. 2 out of 5 classes already finished, thus the student only pays for the 3 remaining classes, not the full program)"] : [])].map((text, i) => <View key={text} style={s.ack}><Text style={s.ackText}>{i + 1}.</Text><Text style={[s.ackText, s.flex]}>{text}</Text></View>)}
      </View>
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </Page>
  } else body = <Page title="Add Schedule" onBack={onClose} footer={<Black label="Next" onPress={next} />}>
    <View style={{ gap: 2 }}><Text style={s.label}>Program details</Text><Text style={s.value}>{program.title}</Text></View>
    <View style={[s.box, s.inline]}><View style={s.flex}><Text style={s.label}>Program details</Text><Text style={s.value} numberOfLines={1}>{[address.line1, address.line2].filter(Boolean).join(", ")}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Change address" hitSlop={8} onPress={() => { setAddressDraft(address); setStep("address") }}><Text style={s.change}>Change</Text></Pressable></View>
    <View style={{ gap: 8 }}><Text style={s.label}>Teaching language</Text><View style={s.chips}>{languages.map(lang => <View key={lang} style={s.chip}><Text style={s.chipText}>{lang}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Remove ${lang}`} hitSlop={8} onPress={() => setLanguages(old => old.filter(v => v !== lang))}><Feather name="x" size={12} color="#555" /></Pressable></View>)}<Pressable accessibilityRole="button" accessibilityLabel="Add teaching language" hitSlop={8} onPress={() => setOpen("language")}><Feather name="plus" size={16} color="#555" /></Pressable></View></View>
    <TextInput accessibilityLabel="Number of student" placeholder="Number of student" placeholderTextColor="#BBB" keyboardType="number-pad" value={students} onChangeText={v => setStudents(v.replace(/\D/g, ""))} style={[s.box, s.input]} />
    {count ? <View style={s.box}><Text style={s.label}>Number of class</Text><TextInput accessibilityLabel="Number of class" keyboardType="number-pad" value={count} onChangeText={v => setCount(v.replace(/\D/g, ""))} style={s.input} /></View>
      : <TextInput accessibilityLabel="Number of class" placeholder="Number of class" placeholderTextColor="#BBB" keyboardType="number-pad" value={count} onChangeText={v => setCount(v.replace(/\D/g, ""))} style={[s.box, s.input]} />}
    <View>
      <View style={[s.box, s.dateRow]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Date" style={s.dateCell} onPress={() => setOpen(open === "date" ? null : "date")}>{date ? <><Text style={s.label}>Date</Text><Text style={s.value}>{dayLabel(date)}</Text></> : <Text style={s.placeholder}>Date</Text>}</Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Repeat" style={s.repeatCell} onPress={() => setOpen(open === "repeat" ? null : "repeat")}><Text style={repeat ? s.value : s.placeholder}>{repeat ? repeat[0].toUpperCase() + repeat.slice(1) : "Repeat"}</Text><Feather name="code" size={12} color="#999" style={{ transform: [{ rotate: "90deg" }] }} /></Pressable>
      </View>
      {open === "repeat" && <View style={s.repeatMenu}>{(["custom", "daily", "weekly"] as const).map(value => <Pressable key={value} accessibilityRole="button" style={s.repeatItem} onPress={() => { setRepeat(value); setOpen(null) }}><Text style={s.repeatText}>{value[0].toUpperCase() + value.slice(1)}</Text>{repeat === value && <Feather name="check" size={12} color={INK} />}</Pressable>)}</View>}
      {open === "date" && <View style={s.calendar}><CoachScheduleContext.Provider value={[]}><MonthCalendar month={calendarMonth} selected={date || defaultDate} cancelled={EMPTY} selectionColor={INK} onMonth={setCalendarMonth} onSelect={d => { setDate(d); setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setOpen(null) }} /></CoachScheduleContext.Provider></View>}
    </View>
    {repeat === "weekly" && <View style={s.weekdays}>{WEEKDAYS.map((day, i) => { const on = weekdays.includes(i); return <Pressable key={day} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={day} onPress={() => setWeekdays(old => on ? old.filter(v => v !== i) : [...old, i])} style={[s.weekday, on && s.weekdayOn]}><Text style={[s.weekdayText, on && s.weekdayTextOn]}>{day}</Text></Pressable> })}</View>}
    <View style={{ gap: 8 }}>
      <Text style={s.label}>Time</Text>
      <View style={s.inline}>
        <Pressable accessibilityRole="button" accessibilityLabel="Start time" style={[s.box, s.timeBox]} onPress={() => setOpen("from")}><Text style={from != null ? s.value : s.placeholder}>{from != null ? clock(from) : "From"}</Text><Feather name="chevron-down" size={14} color="#999" /></Pressable>
        <Text style={s.dash}>–</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="End time" style={[s.box, s.timeBox]} onPress={() => setOpen("to")}><Text style={to != null ? s.value : s.placeholder}>{to != null ? clock(to) : "To"}</Text><Feather name="chevron-down" size={14} color="#999" /></Pressable>
      </View>
      {repeat === "custom" && <Pressable accessibilityRole="button" accessibilityLabel="Add to schedule" style={s.addRow} onPress={addCustom}><Feather name="plus" size={12} color={INK} /><Text style={s.addText}>Add to schedule</Text></Pressable>}
    </View>
    {repeat === "custom" && total > 0 && <View style={{ gap: 8 }}>
      <Text style={s.summary}><Text style={s.summaryStrong}>{total} lessons</Text>{lessons.length ? ` · ${shortDay(lessons[0].date)}${lessons.length > 1 ? ` – ${shortDay(lessons[lessons.length - 1].date)}` : ""}` : ""}</Text>
      <Pressable accessibilityRole="button" onPress={() => setShowDates(v => !v)} style={s.toggle}><Text style={s.toggleText}>{showDates ? "Hide full dates" : "Show full dates"}</Text><Feather name={showDates ? "chevron-up" : "chevron-down"} size={12} color="#555" /></Pressable>
      {showDates && lessons.length > 0 && <LessonList lessons={lessons} />}
      {lessons.length < total && <Text style={s.red}>{lessons.length ? `${total - lessons.length} lesson date${total - lessons.length === 1 ? "" : "s"} left to be added` : "No lesson date added"}</Text>}
    </View>}
    {repeat !== "custom" && <Summary lessons={lessons} open={showDates} onToggle={() => setShowDates(v => !v)} />}
    <View style={s.box}><Text style={s.label}>Pricing (whole program)</Text><View style={s.inline}><Text style={s.hkd}>HKD</Text><TextInput accessibilityLabel="Pricing (whole program)" keyboardType="decimal-pad" value={price} onChangeText={v => setPrice(v.replace(/[^\d.]/g, ""))} style={[s.input, s.flex]} /></View></View>
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: joinAnytime }} onPress={() => setJoinAnytime(v => !v)} style={s.inline}><View style={[s.check, joinAnytime && s.checkOn]}>{joinAnytime && <Feather name="check" size={11} color="white" />}</View><Text style={s.checkLabel}>Allow student to join anytime</Text></Pressable>
      <Text style={s.checkDesc}>students will be able join at any point during the course. If student joining mid-course, the student only pays for the remaining classes (e.g. 2 out of 5 classes already finished, thus the student only pays for the 3 remaining classes, not the full program)</Text>
    </View>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {(open === "from" || open === "to") && <Options title={open === "from" ? "From" : "To"} values={TIMES.filter(t => open === "from" || from == null || t > from).map(t => clock(t))} selected={open === "from" ? (from != null ? clock(from) : undefined) : (to != null ? clock(to) : undefined)} onClose={() => setOpen(null)} onSelect={label => { const t = TIMES.find(v => clock(v) === label)!; if (open === "from") { setFrom(t); if (to != null && to <= t) setTo(null) } else setTo(t) }} />}
    {open === "language" && <Options title="Teaching language" values={LANGUAGES.filter(l => !languages.includes(l))} onClose={() => setOpen(null)} onSelect={lang => setLanguages(old => [...old, lang])} />}
  </Page>

  return <Modal visible animationType="slide" onRequestClose={onClose}><SafeAreaProvider>{body}</SafeAreaProvider></Modal>
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "white" }, flex: { flex: 1 },
  header: { height: 64, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 },
  back: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#EEE", alignItems: "center", justifyContent: "center" }, back0: { width: 34 },
  headerTitle: { fontSize: FONT.headerTitle, color: "#111", fontWeight: "500" },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 30, gap: 18 },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 15 },
  black: { backgroundColor: INK, height: 52, borderRadius: 10, alignItems: "center", justifyContent: "center", boxShadow: "0px 4px 10px rgba(0,0,0,.2)" },
  blackText: { fontSize: FONT.body, color: "white", fontWeight: "500" },
  label: { fontSize: FONT.caption, color: MUTED, lineHeight: 16 },
  value: { fontSize: FONT.body, color: INK, lineHeight: 20 },
  placeholder: { fontSize: FONT.secondary, color: "#BBB" },
  box: { borderWidth: 1, borderColor: LINE, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, minHeight: 50, justifyContent: "center" },
  input: { fontSize: FONT.body, color: INK, padding: 0, minHeight: 20 },
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  change: { fontSize: FONT.caption, color: "#555", textDecorationLine: "underline" },
  chips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 28, borderRadius: 14, borderWidth: 1, borderColor: "#999", paddingHorizontal: 12 },
  chipText: { fontSize: FONT.secondary, color: INK },
  dateRow: { flexDirection: "row", padding: 0, alignItems: "stretch" },
  dateCell: { flex: 1, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8 },
  repeatCell: { width: 112, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, borderLeftWidth: 1, borderColor: LINE },
  repeatMenu: { position: "absolute", right: 0, top: 54, width: 112, backgroundColor: "white", borderRadius: 8, paddingVertical: 4, boxShadow: "0px 4px 13px rgba(0,0,0,.12)", zIndex: 10 },
  repeatItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 7 },
  repeatText: { fontSize: FONT.caption, color: INK },
  calendar: { marginTop: 8, backgroundColor: "white", borderRadius: 13, padding: 12, boxShadow: "0px 4px 13px rgba(0,0,0,.1)" },
  weekdays: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  weekday: { height: 28, minWidth: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, borderWidth: 1, borderColor: "transparent" },
  weekdayOn: { borderColor: INK }, weekdayText: { fontSize: FONT.caption, color: "#AAA" }, weekdayTextOn: { color: INK },
  timeBox: { width: 130, flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 46 },
  dash: { fontSize: FONT.body, color: "#999", marginHorizontal: 6 },
  addRow: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end" }, addText: { fontSize: FONT.caption, color: INK },
  summary: { fontSize: FONT.secondary, color: INK, lineHeight: 20 }, summaryStrong: { fontWeight: "600" },
  toggle: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, borderBottomWidth: 1, borderColor: "#EEE" },
  toggleText: { fontSize: FONT.micro, color: "#555" },
  lessonList: { gap: 12, paddingTop: 10 }, lessonHead: { fontSize: FONT.secondary, color: INK, fontWeight: "500" },
  lessonRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  lessonNo: { fontSize: FONT.heading, color: INK, width: 18 }, lessonDot: { fontSize: FONT.body, color: INK },
  lessonDate: { fontSize: FONT.secondary, color: INK, fontWeight: "500", lineHeight: 18 },
  lessonTime: { fontSize: FONT.caption, color: INK, lineHeight: 17 }, lessonDur: { color: "#AAA" },
  red: { fontSize: FONT.caption, color: RED },
  hkd: { fontSize: FONT.body, color: "#AAA" },
  check: { width: 16, height: 16, borderRadius: 3, borderWidth: 1, borderColor: "#BBB", alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: "#999", borderColor: "#999" },
  checkLabel: { fontSize: FONT.caption, color: "#555" },
  checkDesc: { fontSize: FONT.micro, color: "#AAA", lineHeight: 15, paddingLeft: 22 },
  error: { fontSize: FONT.caption, color: RED },
  map: { height: 220, borderRadius: 8, backgroundColor: "#E9EEF1", alignItems: "center", justifyContent: "center", gap: 8, padding: 16 },
  mapText: { fontSize: FONT.caption, color: "#555", textAlign: "center" },
  shade: { flex: 1, backgroundColor: "rgba(0,0,0,.32)", justifyContent: "flex-end" },
  sheet: { backgroundColor: "white", borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 30 },
  sheetTitle: { fontSize: FONT.headline, color: INK, fontWeight: "600", marginBottom: 8 },
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderColor: "#F0F0F0" },
  optionText: { fontSize: FONT.body, color: INK },
  card: { backgroundColor: "white", borderRadius: 13, padding: 16, gap: 10, boxShadow: "0px 4px 13px rgba(0,0,0,.1)" },
  ring: { width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: TEAL },
  cardMeta: { fontSize: FONT.caption, color: INK },
  classRow: { flexDirection: "row", gap: 10 }, classPhoto: { width: 76, height: 76, borderRadius: 8, overflow: "hidden", backgroundColor: "#F4F4F4" },
  fill: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  classTitle: { fontSize: FONT.body, color: INK, fontWeight: "600" }, classSub: { fontSize: FONT.caption, color: INK },
  classMeta: { fontSize: FONT.micro, color: "#555", lineHeight: 14 },
  price: { fontSize: FONT.secondary, color: INK }, priceValue: { fontSize: FONT.headline, fontWeight: "500" },
  rule: { height: 1, backgroundColor: "#EEE" },
  section: { fontSize: FONT.headline, color: INK, fontWeight: "600" },
  host: { flexDirection: "row", alignItems: "center", gap: 12 },
  hostPhoto: { width: 40, height: 40, borderRadius: 20, overflow: "hidden", backgroundColor: "#F4F4F4" },
  hostName: { fontSize: FONT.secondary, color: INK, fontWeight: "600" }, hostRole: { fontSize: FONT.caption, color: MUTED },
  rating: { fontSize: FONT.caption, color: INK },
  noteLabel: { fontSize: FONT.caption, color: INK }, noteText: { fontSize: FONT.caption, color: "#555" },
  ack: { flexDirection: "row", gap: 6 }, ackText: { fontSize: FONT.micro, color: "#555", lineHeight: 15 },
})
