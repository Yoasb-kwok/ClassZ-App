import { useEffect, useRef, useState, type ReactNode } from "react"
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType, type KeyboardTypeOptions } from "react-native"
import Feather from "@expo/vector-icons/Feather"
import { Page } from "./centre-add-schedule"
import { CATEGORIES, Menu } from "./centre-programs"
import { pickProfileImage } from "./pick-profile-image"
import { errorMessage } from "./api"
import { FONT } from "./typography"

export type BranchProfile = { legalName: string; displayName: string; address1: string; address2: string; city: string; region: string; companyReg: string; businessReg: string; phone: string; email: string }
export type OpeningHours = { day: string; enabled: boolean; from: string; to: string }
export type BranchDescription = { category: string; languages: string[]; description: string; photos: string[]; hours: OpeningHours[]; features: string[] }
type Support = "password" | "language" | "terms" | "contact"

const INK = "#222222", MUTED = "#8A8A8A", LINE = "#DDDDDD", RED = "#E5484D", TEAL = "#0ABAB5"
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
const REGIONS = ["Hong Kong Island", "Kowloon", "New Territories", "Outlying Islands"]
const LANGUAGES = ["Cantonese", "English", "Mandarin", "Japanese", "Korean", "French", "Spanish"]
const MAX_PHOTOS = 10, MAX_WORDS = 250, MAX_BYTES = 5 * 1024 * 1024
export const FEATURES: { title: string; detail: string; icon: keyof typeof Feather.glyphMap }[] = [
  { title: "SEN-inclusive", detail: "SEN-friendly facilities and teaching for children with different learning needs.", icon: "smile" },
  { title: "Small Class Size", detail: "Smaller class groups for more focused attention and interaction.", icon: "users" },
  { title: "Exam / Certificate Pathway", detail: "Supports recognised exams, graded levels, or certificate preparation.", icon: "award" },
  { title: "Performance Opportunity", detail: "Offers chances to perform, showcase, compete, or present work.", icon: "mic" },
]
export const defaultProfile = (name: string, district: string): BranchProfile => ({ legalName: name, displayName: name, address1: "", address2: "", city: district, region: "", companyReg: "", businessReg: "", phone: "", email: "" })
export const defaultDescription = (): BranchDescription => ({ category: "", languages: ["Cantonese", "English"], description: "", photos: [], hours: DAYS.map(day => ({ day, enabled: day === "Wednesday", from: "09:00 AM", to: "06:00 PM" })), features: [] })
const minutesOf = (time: string) => { const [clock, period] = time.split(" "); const [h, m] = clock.split(":").map(Number); return (h % 12 + (period === "PM" ? 12 : 0)) * 60 + m }
const dataBytes = (dataUrl: string) => Math.floor((dataUrl.split(",")[1]?.length || 0) * 3 / 4)

export function CentreLogo({ source, onChange }: { source: ImageSourcePropType; onChange?: (dataUrl: string) => void }) {
  const [error, setError] = useState("")
  const pick = () => pickProfileImage({ crop: true }).then(result => { if (!result) return; if (dataBytes(result.dataUrl) > MAX_BYTES) throw new Error("Please choose an image smaller than 5MB."); setError(""); onChange?.(result.dataUrl) }).catch(e => setError(errorMessage(e)))
  return <View style={s.logoWrap}>
    <View style={s.logo}><Image source={source} style={s.logoImage} resizeMode="contain" /></View>
    {onChange && <Pressable accessibilityRole="button" accessibilityLabel="Change centre logo" hitSlop={8} onPress={pick} style={s.logoBadge}><Feather name="edit-2" size={11} color="white" /></Pressable>}
    {!!error && <Text accessibilityRole="alert" style={[s.error, { marginTop: 10 }]}>{error}</Text>}
  </View>
}

export function CentreInformation({ id, profile, logo, onLogo, onBack, onEdit }: { id: string; profile: BranchProfile; logo: ImageSourcePropType; onLogo: (dataUrl: string) => void; onBack: () => void; onEdit: () => void }) {
  const address = [profile.address1, profile.address2, profile.city, profile.region].filter(Boolean).join(",\n")
  const rows: [string, string][] = [["Centre ID", id], ["Legal name", profile.legalName], ["Display name", profile.displayName], ["Address", address], ["Company registration number", profile.companyReg], ["Business registration number", profile.businessReg], ["Centre phone number", profile.phone], ["Centre email address", profile.email]]
  return <Page title="Centre Information" onBack={onBack}>
    <CentreLogo source={logo} onChange={onLogo} />
    <Pressable accessibilityRole="button" accessibilityLabel="Edit centre information" hitSlop={8} onPress={onEdit} style={s.editLink}><Text style={s.editText}>Edit</Text></Pressable>
    <View>
      <View style={s.infoRow}><Text style={s.infoLabel}>Status</Text><Text style={[s.infoValue, { color: TEAL }]}>Active</Text></View>
      {rows.map(([label, value]) => <View key={label} style={s.infoRow}><Text style={s.infoLabel}>{label}</Text><Text style={s.infoValue}>{value || "—"}</Text></View>)}
    </View>
  </Page>
}

function Input({ label, value, onChange, keyboard, maxLength, style }: { label: string; value: string; onChange: (value: string) => void; keyboard?: KeyboardTypeOptions; maxLength?: number; style?: object }) {
  const [focused, setFocused] = useState(false)
  return <View style={[s.box, !!value && s.boxFilled, focused && s.boxFocused, style]}>
    {!!value && <Text style={s.label}>{label}</Text>}
    <View style={s.inputRow}>
      <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor="#BBB" value={value} onChangeText={onChange} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} keyboardType={keyboard} autoCapitalize={keyboard === "email-address" ? "none" : "sentences"} maxLength={maxLength} style={[s.input, s.flex]} />
      {focused && !!value && <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={8} onPress={() => onChange("")}><Feather name="x-circle" size={15} color="#AAA" /></Pressable>}
    </View>
  </View>
}

export function CentreInformationEdit({ initial, logo, onLogo, onBack, onSave }: { initial: BranchProfile; logo: ImageSourcePropType; onLogo: (dataUrl: string) => void; onBack: () => void; onSave: (profile: BranchProfile) => void }) {
  const [form, setForm] = useState(initial)
  const [regionOpen, setRegionOpen] = useState(false)
  const [error, setError] = useState("")
  const set = (key: keyof BranchProfile) => (value: string) => { setForm(old => ({ ...old, [key]: value })); setError("") }
  const save = () => {
    const value = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as BranchProfile
    if (!value.legalName) return setError("Please enter the legal name.")
    if (!value.displayName) return setError("Please enter the display name.")
    if (value.phone && !/^[+\d ()-]{8,20}$/.test(value.phone)) return setError("Please enter a valid centre phone number.")
    if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) return setError("Please enter a valid centre email address.")
    onSave(value)
  }
  return <Page title="Centre Information" onBack={onBack} footer={<Pressable accessibilityRole="button" onPress={save} style={s.black}><Text style={s.blackText}>Save</Text></Pressable>}>
    <CentreLogo source={logo} onChange={onLogo} />
    <View style={s.fields}>
      <Input label="Legal Name" value={form.legalName} onChange={set("legalName")} maxLength={120} />
      <Input label="Display name" value={form.displayName} onChange={set("displayName")} maxLength={80} />
      <Input label="Address line 1" value={form.address1} onChange={set("address1")} maxLength={120} />
      <Input label="Address line 2" value={form.address2} onChange={set("address2")} maxLength={120} />
      <View style={[s.two, { zIndex: regionOpen ? 10 : 0 }]}>
        <View style={s.flex}><Input label="City" value={form.city} onChange={set("city")} maxLength={60} style={s.flex} /></View>
        <View style={s.flex}>
          <Pressable accessibilityRole="button" accessibilityLabel="Region" onPress={() => setRegionOpen(v => !v)} style={[s.box, !!form.region && s.boxFilled, s.select, s.flex]}>
            <View style={s.flex}>{form.region ? <><Text style={s.label}>Region</Text><Text style={s.value} numberOfLines={1}>{form.region}</Text></> : <Text style={s.placeholder}>Region</Text>}</View>
            <Feather name="chevron-down" size={16} color="#AAA" />
          </Pressable>
          {regionOpen && <Menu values={REGIONS} selected={form.region} style={s.regionMenu} onSelect={region => { set("region")(region); setRegionOpen(false) }} />}
        </View>
      </View>
      <Input label="Company registration number" value={form.companyReg} onChange={set("companyReg")} maxLength={30} />
      <Input label="Business registration number" value={form.businessReg} onChange={set("businessReg")} maxLength={30} />
      <Input label="Centre phone number" value={form.phone} onChange={set("phone")} keyboard="phone-pad" maxLength={20} />
      <Input label="Centre Email address" value={form.email} onChange={set("email")} keyboard="email-address" maxLength={120} />
    </View>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </Page>
}

const ROW = 30
const WHEEL = [Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")), Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")), ["AM", "PM"]]
function WheelColumn({ values, value, onChange }: { values: string[]; value: string; onChange: (value: string) => void }) {
  const ref = useRef<ScrollView>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const index = Math.max(0, values.indexOf(value))
  useEffect(() => () => clearTimeout(timer.current), [])
  const settle = (y: number) => { clearTimeout(timer.current); timer.current = setTimeout(() => { const i = Math.min(values.length - 1, Math.max(0, Math.round(y / ROW))); ref.current?.scrollTo({ y: i * ROW, animated: true }); if (values[i] !== value) onChange(values[i]) }, 120) }
  return <ScrollView ref={ref} style={s.wheelColumn} nestedScrollEnabled showsVerticalScrollIndicator={false} snapToInterval={ROW} decelerationRate="fast" scrollEventThrottle={32} contentContainerStyle={{ paddingVertical: ROW * 2 }} onLayout={() => ref.current?.scrollTo({ y: index * ROW, animated: false })} onScroll={e => settle(e.nativeEvent.contentOffset.y)}>
    {values.map((item, i) => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: i === index }} accessibilityLabel={item} style={s.wheelCell} onPress={() => { ref.current?.scrollTo({ y: i * ROW, animated: true }); onChange(item) }}><Text style={[s.wheelText, i === index && s.wheelTextOn]}>{item}</Text></Pressable>)}
  </ScrollView>
}
function TimeWheel({ value, onChange, style }: { value: string; onChange: (value: string) => void; style?: object }) {
  const [clock, period] = value.split(" ")
  const [hour, minute] = clock.split(":")
  const parts = [hour, minute, period]
  const update = (i: number) => (next: string) => { const out = [...parts]; out[i] = next; onChange(`${out[0]}:${out[1]} ${out[2]}`) }
  return <View style={[s.wheel, style]}>
    <View pointerEvents="none" style={s.wheelBand}><View style={s.wheelBox} /><Text style={s.wheelColon}>:</Text><View style={s.wheelBox} /><View style={[s.wheelBox, { marginLeft: 6 }]} /></View>
    <View style={s.wheelColumns}>
      <WheelColumn values={WHEEL[0]} value={hour} onChange={update(0)} />
      <View style={{ width: 10 }} />
      <WheelColumn values={WHEEL[1]} value={minute} onChange={update(1)} />
      <View style={{ width: 6 }} />
      <WheelColumn values={WHEEL[2]} value={period} onChange={update(2)} />
    </View>
  </View>
}

export function CentreDescriptionPage({ initial, logo, onLogo, onBack, onSave }: { initial: BranchDescription; logo: ImageSourcePropType; onLogo: (dataUrl: string) => void; onBack: () => void; onSave: (value: BranchDescription) => void }) {
  const [form, setForm] = useState(initial)
  const [open, setOpen] = useState<"category" | "language" | null>(null)
  const [picker, setPicker] = useState<{ day: string; part: "from" | "to" } | null>(null)
  const [error, setError] = useState("")
  const patch = (next: Partial<BranchDescription>) => { setForm(old => ({ ...old, ...next })); setError("") }
  const setDay = (day: string, next: Partial<OpeningHours>) => patch({ hours: form.hours.map(item => item.day === day ? { ...item, ...next } : item) })
  const addPhoto = () => {
    if (form.photos.length >= MAX_PHOTOS) return setError(`You can add up to ${MAX_PHOTOS} centre photos.`)
    pickProfileImage({ crop: false }).then(result => { if (!result) return; if (dataBytes(result.dataUrl) > MAX_BYTES) throw new Error("Please choose an image smaller than 5MB."); setForm(old => ({ ...old, photos: [...old.photos, result.dataUrl] })); setError("") }).catch(e => setError(errorMessage(e)))
  }
  const next = () => {
    const words = form.description.trim() ? form.description.trim().split(/\s+/).length : 0
    if (words > MAX_WORDS) return setError(`Keep the description within ${MAX_WORDS} words.`)
    if (!form.languages.length) return setError("Please select at least one teaching language.")
    const invalid = form.hours.find(day => day.enabled && minutesOf(day.from) >= minutesOf(day.to))
    if (invalid) return setError(`${invalid.day}: closing time must be after opening time.`)
    onSave({ ...form, description: form.description.trim() })
  }
  const options = LANGUAGES.filter(lang => !form.languages.includes(lang))
  return <Page title="Centre Description" onBack={onBack} footer={<Pressable accessibilityRole="button" onPress={next} style={s.black}><Text style={s.blackText}>Next</Text></Pressable>}>
    <CentreLogo source={logo} onChange={onLogo} />
    <View style={{ zIndex: open === "category" ? 10 : 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Centre category" onPress={() => setOpen(v => v === "category" ? null : "category")} style={[s.box, s.boxFilled, s.select]}>
        <View style={s.flex}><Text style={s.label}>Centre category</Text><Text style={form.category ? s.value : s.placeholder}>{form.category || "Please select"}</Text></View>
        <Feather name="chevron-down" size={16} color="#AAA" />
      </Pressable>
      {open === "category" && <Menu values={CATEGORIES} selected={form.category} style={s.categoryMenu} onSelect={category => { patch({ category }); setOpen(null) }} />}
    </View>
    <View style={[s.group, { zIndex: open === "language" ? 10 : 0 }]}>
      <Text style={s.label}>Teaching language</Text>
      <View style={s.chips}>
        {form.languages.map(lang => <View key={lang} style={s.chip}><Text style={s.chipText}>{lang}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Remove ${lang}`} hitSlop={8} onPress={() => patch({ languages: form.languages.filter(v => v !== lang) })}><Feather name="x" size={11} color="#888" /></Pressable></View>)}
        {!!options.length && <Pressable accessibilityRole="button" accessibilityLabel="Add teaching language" hitSlop={8} onPress={() => setOpen(v => v === "language" ? null : "language")}><Feather name="plus" size={15} color="#888" /></Pressable>}
      </View>
      {open === "language" && <Menu values={options} style={s.languageMenu} onSelect={lang => { patch({ languages: [...form.languages, lang] }); setOpen(null) }} />}
    </View>
    <View style={[s.box, s.boxFilled, s.descBox]}>
      <Text style={s.label}>Description</Text>
      <TextInput accessibilityLabel="Description" placeholder="No more than 250 words" placeholderTextColor="#BBB" multiline value={form.description} onChangeText={description => patch({ description })} onFocus={() => setOpen(null)} style={[s.input, s.desc]} />
    </View>
    {!!form.photos.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.thumbStrip} contentContainerStyle={s.thumbs}>{form.photos.map((uri, i) => <View key={`${i}-${uri.slice(-16)}`} style={s.thumb}>
      <Image source={{ uri }} style={s.fill} resizeMode="cover" />
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove centre photo ${i + 1}`} hitSlop={8} onPress={() => patch({ photos: form.photos.filter((_, j) => j !== i) })} style={s.remove}><Feather name="x" size={10} color="white" /></Pressable>
    </View>)}</ScrollView>}
    <Pressable accessibilityRole="button" accessibilityLabel="Add centre photos" onPress={addPhoto} style={s.upload}>
      <Feather name="upload-cloud" size={18} color="#999" />
      <Text style={s.uploadTitle}>Centre photos</Text>
      <Text style={s.uploadHint}>Max file size up to 5MB</Text>
    </Pressable>
    <View>
      <Text style={s.label}>Opening Hours</Text>
      {form.hours.map(day => <View key={day.day} style={[s.day, { zIndex: picker?.day === day.day ? 10 : 0 }]}>
        <View style={s.dayRow}>
          <Text style={[s.dayText, !day.enabled && s.dayOff]}>{day.day}</Text>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: day.enabled }} accessibilityLabel={`${day.day} opening hours`} hitSlop={8} onPress={() => { setDay(day.day, { enabled: !day.enabled }); setPicker(null) }} style={[s.switch, day.enabled && s.switchOn]}><View style={[s.knob, day.enabled && s.knobOn]} /></Pressable>
        </View>
        {day.enabled && <View style={s.times}>
          {(["from", "to"] as const).map((part, i) => { const on = picker?.day === day.day && picker.part === part; return <View key={part} style={s.timeRow}>
            {i === 1 && <Text style={s.dash}>–</Text>}
            <View>
              <Pressable accessibilityRole="button" accessibilityLabel={`${day.day} ${part === "from" ? "opening" : "closing"} time`} onPress={() => setPicker(on ? null : { day: day.day, part })} style={[s.timeBox, on && s.boxFocused]}><Text style={s.timeText}>{day[part]}</Text><Feather name={on ? "chevron-up" : "chevron-down"} size={14} color="#999" /></Pressable>
              {on && <TimeWheel value={day[part]} onChange={value => setDay(day.day, { [part]: value })} style={s.wheelPosition} />}
            </View>
          </View> })}
        </View>}
      </View>)}
    </View>
    <View style={s.group}>
      <Text style={s.label}>Additional information</Text>
      {FEATURES.map(feature => { const on = form.features.includes(feature.title); return <Pressable key={feature.title} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={feature.title} onPress={() => patch({ features: on ? form.features.filter(v => v !== feature.title) : [...form.features, feature.title] })} style={s.feature}>
        <View style={[s.check, on && s.checkOn]}>{on && <Feather name="check" size={10} color="white" />}</View>
        <Feather name={feature.icon} size={24} color="#777" />
        <View style={s.flex}><Text style={s.featureTitle}>{feature.title}</Text><Text style={s.featureDetail}>{feature.detail}</Text></View>
      </Pressable> })}
    </View>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </Page>
}

export function CentreSettings({ name, logo, onLogo, onBack, onAccount, onSupport, onTeam, onPayout, onDelete }: { name: string; logo: ImageSourcePropType; onLogo: (dataUrl: string) => void; onBack: () => void; onAccount: () => void; onSupport: (target: Support) => void; onTeam: () => void; onPayout: () => void; onDelete: () => void }) {
  const sections: [string, [string, keyof typeof Feather.glyphMap, () => void][]][] = [
    ["Profile", [["My account", "user", onAccount]]],
    ["Preference", [["Language", "globe", () => onSupport("language")]]],
    ["Privacy", [["Change password", "lock", () => onSupport("password")], ["Terms & Conditions", "file-text", () => onSupport("terms")]]],
    ["Assistance", [["Help centre", "help-circle", () => onSupport("contact")], ["Contact us", "phone", () => onSupport("contact")], ["Report", "alert-circle", () => onSupport("contact")]]],
    ["Business", [["Team & permissions", "users", onTeam], ["Payout account", "credit-card", onPayout]]],
  ]
  return <Page title="Settings" onBack={onBack}>
    <View style={{ gap: 12 }}><CentreLogo source={logo} onChange={onLogo} /><Text style={s.settingsName}>{name}</Text></View>
    {sections.map(([title, rows]) => <View key={title}>
      <Text style={s.sectionTitle}>{title}</Text>
      {rows.map(([label, icon, action]) => <Pressable key={label} accessibilityRole="button" onPress={action} style={s.settingsRow}><Feather name={icon} size={15} color="#555" /><Text style={s.settingsLabel}>{label}</Text><Feather name="chevron-right" size={16} color="#555" /></Pressable>)}
    </View>)}
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onDelete} style={s.deleteBranch}><Text style={s.deleteText}>Delete branch</Text></Pressable>
  </Page>
}

const s = StyleSheet.create({
  flex: { flex: 1 }, fill: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  logoWrap: { alignItems: "center" },
  logo: { width: 112, height: 112, borderRadius: 56, backgroundColor: "#F2F2F2", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  logoImage: { width: "100%", height: "100%" },
  logoBadge: { position: "absolute", top: 84, left: "50%", marginLeft: 30, width: 26, height: 26, borderRadius: 13, backgroundColor: INK, borderWidth: 2, borderColor: "white", alignItems: "center", justifyContent: "center" },
  editLink: { alignSelf: "flex-end", marginTop: -8 }, editText: { fontSize: FONT.caption, color: INK, textDecorationLine: "underline" },
  infoRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 16, paddingVertical: 19 },
  infoLabel: { fontSize: FONT.secondary, color: INK, maxWidth: "48%", lineHeight: 19 }, infoValue: { flex: 1, fontSize: FONT.secondary, color: "#555", textAlign: "right", lineHeight: 19 },
  fields: { gap: 16 }, two: { flexDirection: "row", gap: 10 },
  box: { borderWidth: 1, borderColor: LINE, borderRadius: 8, paddingHorizontal: 12, minHeight: 50, justifyContent: "center", backgroundColor: "white" },
  boxFilled: { minHeight: 64, paddingVertical: 10, gap: 2 }, boxFocused: { borderColor: "#999" },
  label: { fontSize: FONT.caption, color: MUTED, lineHeight: 16 },
  value: { fontSize: FONT.bodyLg, color: INK, lineHeight: 20 }, placeholder: { fontSize: FONT.bodyLg, color: "#BBB", lineHeight: 20 },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { fontSize: FONT.bodyLg, color: INK, padding: 0, minHeight: 20 },
  select: { flexDirection: "row", alignItems: "center", gap: 8 },
  regionMenu: { top: 70, right: 0, width: 190 }, categoryMenu: { top: 70, left: 8, width: 222 }, languageMenu: { top: 56, left: 0, width: 190 },
  group: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 30, borderRadius: 15, borderWidth: 1, borderColor: "#CCC", paddingHorizontal: 12 },
  chipText: { fontSize: FONT.secondary, color: INK },
  descBox: { minHeight: 100, justifyContent: "flex-start" }, desc: { minHeight: 60, textAlignVertical: "top", lineHeight: 20 },
  thumbStrip: { marginRight: -20 }, thumbs: { gap: 8, paddingRight: 20 },
  thumb: { width: 165, height: 106, borderRadius: 6, overflow: "hidden", backgroundColor: "#F4F4F4" },
  remove: { position: "absolute", top: 6, right: 6, width: 18, height: 18, borderRadius: 9, backgroundColor: "rgba(34,34,34,.85)", alignItems: "center", justifyContent: "center" },
  upload: { height: 90, borderWidth: 1, borderColor: LINE, borderRadius: 8, alignItems: "center", justifyContent: "center", gap: 2 },
  uploadTitle: { fontSize: FONT.caption, color: "#555", marginTop: 2 }, uploadHint: { fontSize: FONT.micro, color: "#AAA" },
  day: { paddingVertical: 10, gap: 10 }, dayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 36 },
  dayText: { fontSize: FONT.secondary, color: INK }, dayOff: { color: "#BBB" },
  switch: { width: 36, height: 20, borderRadius: 10, backgroundColor: "#E5E5E5", padding: 2, justifyContent: "center" }, switchOn: { backgroundColor: INK },
  knob: { width: 16, height: 16, borderRadius: 8, backgroundColor: "white", alignSelf: "flex-start" }, knobOn: { alignSelf: "flex-end" },
  times: { flexDirection: "row", alignItems: "flex-start" }, timeRow: { flexDirection: "row", alignItems: "center" },
  timeBox: { width: 137, height: 38, borderWidth: 1, borderColor: LINE, borderRadius: 8, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  timeText: { fontSize: FONT.secondary, color: INK }, dash: { fontSize: FONT.body, color: "#999", marginHorizontal: 10, lineHeight: 38 },
  wheel: { width: 137, height: ROW * 5 + 16, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: "white", borderRadius: 10, boxShadow: "0px 4px 16px rgba(0,0,0,.14)" },
  wheelPosition: { position: "absolute", top: 44, left: 0 },
  wheelBand: { position: "absolute", top: 8 + ROW * 2, left: 12, right: 12, height: ROW, flexDirection: "row", alignItems: "center" },
  wheelBox: { flex: 1, height: ROW - 4, borderWidth: 1, borderColor: "#DDD", borderRadius: 4 }, wheelColon: { width: 10, textAlign: "center", fontSize: FONT.caption, color: INK },
  wheelColumns: { flexDirection: "row", flex: 1 }, wheelColumn: { flex: 1 },
  wheelCell: { height: ROW, alignItems: "center", justifyContent: "center" },
  wheelText: { fontSize: FONT.caption, color: "#C4C4C4" }, wheelTextOn: { color: INK, fontWeight: "500" },
  feature: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  check: { width: 14, height: 14, borderRadius: 3, borderWidth: 1, borderColor: "#BBB", alignItems: "center", justifyContent: "center" }, checkOn: { backgroundColor: INK, borderColor: INK },
  featureTitle: { fontSize: FONT.caption, color: INK, fontWeight: "600", lineHeight: 17 }, featureDetail: { fontSize: FONT.micro, color: MUTED, lineHeight: 14 },
  black: { backgroundColor: INK, height: 54, borderRadius: 10, alignItems: "center", justifyContent: "center", boxShadow: "0px 4px 10px rgba(0,0,0,.2)" },
  blackText: { fontSize: FONT.body, color: "white", fontWeight: "500" },
  error: { fontSize: FONT.caption, color: RED, textAlign: "left" },
  settingsName: { fontSize: FONT.body, color: INK, fontWeight: "500", textAlign: "center" },
  sectionTitle: { fontSize: FONT.body, color: INK, fontWeight: "600", marginBottom: 4 },
  settingsRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 42 }, settingsLabel: { flex: 1, fontSize: FONT.secondary, color: "#444" },
  deleteBranch: { alignSelf: "center", paddingVertical: 8 }, deleteText: { fontSize: FONT.caption, color: "#777", textDecorationLine: "underline" },
})
