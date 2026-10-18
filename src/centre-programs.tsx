import { useState, type ReactNode } from "react"
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType } from "react-native"
import Feather from "@expo/vector-icons/Feather"
import { Page } from "./centre-add-schedule"
import { pickPhotos } from "./coach-schedule-screens"
import { FONT } from "./typography"

export type CentreProgram = { id: string; name: string; category: string; description: string; ageFrom: number; ageTo: number; photos: string[]; sen: boolean; newcomers: boolean; imageTitle?: string }
export type ProgramItem = { program: CentreProgram; image?: ImageSourcePropType }

export const CATEGORIES = ["Academic", "Music", "Art", "Dance", "Sports", "STEM", "Language", "High schools", "Other"]
const AGES = Array.from({ length: 19 }, (_, i) => String(i))
const MAX_PHOTOS = 5, MAX_WORDS = 250
const INK = "#222222", MUTED = "#8A8A8A", LINE = "#DDDDDD", RED = "#E5484D"
const words = (text: string) => text.trim() ? text.trim().split(/\s+/).length : 0

export function CentrePrograms({ items, fallback, onBack, onAdd, onOpen }: { items: ProgramItem[]; fallback: ImageSourcePropType; onBack: () => void; onAdd: () => void; onOpen: (id: string) => void }) {
  return <Page title="Programs" onBack={onBack}>
    <Pressable accessibilityRole="button" accessibilityLabel="Add Program" onPress={onAdd} style={s.addProgram}><Text style={s.addProgramText}>Add Program</Text><Feather name="plus" size={14} color={INK} /></Pressable>
    {items.map(({ program, image }) => <Pressable key={program.id} accessibilityRole="button" accessibilityLabel={`Edit ${program.name}`} style={s.card} onPress={() => onOpen(program.id)}>
      <View style={s.cardPhoto}><Image source={image || fallback} style={s.fill} resizeMode="cover" />{program.sen && <View style={s.sen}><Feather name="check-circle" size={11} color={INK} /><Text style={s.senText}>SEN</Text></View>}</View>
      <View style={s.cardBody}><Text style={s.cardTitle} numberOfLines={1}>{program.name}</Text><Text style={s.cardAge}>Age {program.ageFrom}-{program.ageTo}</Text></View>
    </Pressable>)}
    {!items.length && <Text style={s.empty}>No programs yet.</Text>}
  </Page>
}

function Field({ label, filled, children }: { label: string; filled: boolean; children: ReactNode }) {
  return <View style={[s.box, filled && s.boxFilled]}>{filled && <Text style={s.label}>{label}</Text>}{children}</View>
}
export function Menu({ values, selected, onSelect, style }: { values: string[]; selected?: string; onSelect: (value: string) => void; style?: object }) {
  return <View style={[s.menu, style]}><ScrollView style={{ maxHeight: 380 }} nestedScrollEnabled>{values.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === selected }} style={[s.menuItem, value === selected && s.menuItemOn]} onPress={() => onSelect(value)}><Text style={s.menuText}>{value}</Text>{value === selected && <Feather name="check" size={13} color={INK} />}</Pressable>)}</ScrollView></View>
}
function Check({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onPress} style={s.checkRow}><View style={[s.check, checked && s.checkOn]}>{checked && <Feather name="check" size={10} color="white" />}</View><Text style={s.checkText}>{label}</Text></Pressable>
}

export function ProgramEditor({ initial, defaultImage, onBack, onSave, onDelete }: { initial?: CentreProgram; defaultImage?: ImageSourcePropType; onBack: () => void; onSave: (program: CentreProgram) => void; onDelete?: () => void }) {
  const [name, setName] = useState(initial?.name || "")
  const [category, setCategory] = useState(initial?.category || "")
  const [description, setDescription] = useState(initial?.description || "")
  const [ageFrom, setAgeFrom] = useState(initial ? String(initial.ageFrom) : "")
  const [ageTo, setAgeTo] = useState(initial ? String(initial.ageTo) : "")
  const [photos, setPhotos] = useState(initial?.photos || [])
  const [keepDefault, setKeepDefault] = useState(!!initial?.imageTitle && !!defaultImage)
  const [sen, setSen] = useState(initial?.sen ?? false)
  const [newcomers, setNewcomers] = useState(initial?.newcomers ?? false)
  const [open, setOpen] = useState<"category" | "from" | "to" | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState("")
  const total = photos.length + (keepDefault ? 1 : 0)
  const toggle = (next: typeof open) => setOpen(old => old === next ? null : next)

  const addPhotos = () => {
    if (total >= MAX_PHOTOS) return setError(`You can add up to ${MAX_PHOTOS} photos.`)
    pickPhotos(MAX_PHOTOS - total).then(({ uris, tooLarge }) => { setError(tooLarge ? `${tooLarge} photo${tooLarge > 1 ? "s were" : " was"} over 5MB and skipped.` : ""); if (uris.length) setPhotos(old => [...old, ...uris]) }).catch(e => setError(e instanceof Error ? e.message : "Couldn't open your photos."))
  }
  const save = () => {
    setError("")
    if (!name.trim()) return setError("Enter the program name.")
    if (!category) return setError("Select a program category.")
    if (words(description) > MAX_WORDS) return setError(`Description must be no more than ${MAX_WORDS} words.`)
    if (ageFrom === "" || ageTo === "") return setError("Select the age range.")
    if (Number(ageFrom) > Number(ageTo)) return setError("The age range is invalid.")
    onSave({ id: initial?.id || `program-${Date.now()}`, name: name.trim(), category, description: description.trim(), ageFrom: Number(ageFrom), ageTo: Number(ageTo), photos, sen, newcomers, imageTitle: keepDefault ? initial?.imageTitle : undefined })
  }
  const thumbs: { key: string; source: ImageSourcePropType; remove: () => void }[] = [
    ...(keepDefault && defaultImage ? [{ key: "default", source: defaultImage, remove: () => setKeepDefault(false) }] : []),
    ...photos.map((uri, i) => ({ key: `${i}-${uri.slice(-16)}`, source: { uri }, remove: () => setPhotos(old => old.filter((_, j) => j !== i)) })),
  ]

  return <Page title={initial ? "Edit Program" : "Add Program"} onBack={onBack} footer={<View style={s.footer}>
    <Pressable accessibilityRole="button" onPress={save} style={s.black}><Text style={s.blackText}>{initial ? "Save" : "Done"}</Text></Pressable>
    {initial && onDelete && <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setConfirmDelete(true)}><Text style={s.delete}>Delete program</Text></Pressable>}
  </View>}>
    <View style={s.intro}><Text style={s.title}>Program details</Text><Text style={s.subtitle}>Fill in your program information</Text></View>
    <Field label="Program name" filled={!!name}><TextInput accessibilityLabel="Program name" placeholder="Program name" placeholderTextColor="#BBB" value={name} onChangeText={setName} onFocus={() => setOpen(null)} maxLength={80} style={s.input} /></Field>
    <View style={{ zIndex: open === "category" ? 10 : 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Program category" onPress={() => toggle("category")} style={[s.box, s.boxFilled, s.select]}>
        <View style={s.flex}><Text style={s.label}>Program category</Text><Text style={category ? s.value : s.placeholder}>{category || "Please select"}</Text></View>
        <Feather name="chevron-down" size={16} color="#AAA" />
      </Pressable>
      {open === "category" && <Menu values={CATEGORIES} selected={category} style={s.categoryMenu} onSelect={value => { setCategory(value); setOpen(null) }} />}
    </View>
    <View style={[s.box, s.boxFilled, s.descBox]}>
      <Text style={s.label}>Description</Text>
      <TextInput accessibilityLabel="Description" placeholder="No more than 250 words" placeholderTextColor="#BBB" multiline value={description} onChangeText={setDescription} onFocus={() => setOpen(null)} style={[s.input, s.desc]} />
    </View>
    <View style={[s.ageGroup, { zIndex: open === "from" || open === "to" ? 10 : 0 }]}>
      <Text style={s.label}>Age range</Text>
      <View style={s.ageRow}>
        {(["from", "to"] as const).map((key, i) => { const value = key === "from" ? ageFrom : ageTo; return <View key={key} style={s.ageRow}>
          {i === 1 && <Text style={s.dash}>–</Text>}
          <View>
            <Pressable accessibilityRole="button" accessibilityLabel={key === "from" ? "Age from" : "Age to"} onPress={() => toggle(key)} style={[s.box, s.ageBox]}><Text style={value ? s.value : s.placeholder}>{value || (key === "from" ? "From" : "To")}</Text><Feather name="chevron-down" size={16} color="#AAA" /></Pressable>
            {open === key && <Menu values={AGES} selected={value} style={s.ageMenu} onSelect={v => { (key === "from" ? setAgeFrom : setAgeTo)(v); setOpen(null) }} />}
          </View>
        </View> })}
      </View>
    </View>
    {!!thumbs.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.thumbStrip} contentContainerStyle={s.thumbs}>{thumbs.map(t => <View key={t.key} style={s.thumb}>
      <Image source={t.source} style={s.fill} resizeMode="cover" />
      <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={8} onPress={t.remove} style={s.remove}><Feather name="x" size={10} color="white" /></Pressable>
    </View>)}</ScrollView>}
    <Pressable accessibilityRole="button" accessibilityLabel="Add program photos" onPress={addPhotos} style={s.upload}>
      <Feather name="upload-cloud" size={18} color="#999" />
      <Text style={s.uploadTitle}>Program photos</Text>
      <Text style={s.uploadHint}>Max file size up to 5MB</Text>
    </Pressable>
    <View style={s.settings}>
      <Text style={s.label}>Program setting</Text>
      <Check label="Special Education Needs (SEN) friendly" checked={sen} onPress={() => setSen(v => !v)} />
      <Check label="Welcome newcomers without experience" checked={newcomers} onPress={() => setNewcomers(v => !v)} />
    </View>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {confirmDelete && <Modal transparent visible animationType="fade" onRequestClose={() => setConfirmDelete(false)}><View style={s.shade}><View style={s.dialog}>
      <Text style={s.dialogTitle}>Delete program?</Text>
      <Text style={s.dialogCopy}>{name || "This program"} will be removed from your programs. Existing schedules stay on the calendar.</Text>
      <Pressable accessibilityRole="button" onPress={() => { setConfirmDelete(false); onDelete?.() }} style={s.black}><Text style={s.blackText}>Delete</Text></Pressable>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setConfirmDelete(false)}><Text style={s.delete}>Cancel</Text></Pressable>
    </View></View></Modal>}
  </Page>
}

const s = StyleSheet.create({
  flex: { flex: 1 }, fill: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  addProgram: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" }, addProgramText: { fontSize: FONT.caption, color: INK },
  card: { backgroundColor: "white", borderRadius: 13, overflow: "hidden", boxShadow: "0px 4px 13px rgba(0,0,0,.1)" },
  cardPhoto: { height: 150, backgroundColor: "#F4F4F4" },
  sen: { position: "absolute", top: 10, left: 10, flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "white", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
  senText: { fontSize: FONT.micro, fontWeight: "700", color: INK },
  cardBody: { paddingHorizontal: 16, paddingVertical: 14, gap: 10 }, cardTitle: { fontSize: FONT.body, fontWeight: "600", color: INK }, cardAge: { fontSize: FONT.caption, color: "#555" },
  empty: { fontSize: FONT.secondary, color: "#AAA", textAlign: "center", paddingVertical: 30 },
  intro: { gap: 4 }, title: { fontSize: FONT.body, fontWeight: "600", color: INK }, subtitle: { fontSize: FONT.caption, color: MUTED },
  box: { borderWidth: 1, borderColor: LINE, borderRadius: 8, paddingHorizontal: 12, minHeight: 50, justifyContent: "center", backgroundColor: "white" },
  boxFilled: { minHeight: 64, paddingVertical: 10, gap: 2 },
  label: { fontSize: FONT.caption, color: MUTED, lineHeight: 16 },
  value: { fontSize: FONT.bodyLg, color: INK, lineHeight: 20 }, placeholder: { fontSize: FONT.bodyLg, color: "#BBB", lineHeight: 20 },
  input: { fontSize: FONT.bodyLg, color: INK, padding: 0, minHeight: 20 },
  select: { flexDirection: "row", alignItems: "center", gap: 8 },
  descBox: { minHeight: 100, justifyContent: "flex-start" }, desc: { minHeight: 60, textAlignVertical: "top", lineHeight: 20 },
  menu: { position: "absolute", backgroundColor: "white", borderRadius: 10, padding: 6, boxShadow: "0px 4px 16px rgba(0,0,0,.14)" },
  categoryMenu: { top: 70, left: 8, width: 222 }, ageMenu: { top: 54, left: 0, width: 130 },
  menuItem: { height: 40, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, borderRadius: 6 },
  menuItemOn: { backgroundColor: "#EFEFEF" }, menuText: { fontSize: FONT.secondary, color: INK },
  ageGroup: { gap: 8 }, ageRow: { flexDirection: "row", alignItems: "center" },
  ageBox: { width: 130, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dash: { fontSize: FONT.body, color: "#999", marginHorizontal: 12 },
  thumbStrip: { marginRight: -20 }, thumbs: { gap: 8, paddingRight: 20 },
  thumb: { width: 165, height: 106, borderRadius: 6, overflow: "hidden", backgroundColor: "#F4F4F4" },
  remove: { position: "absolute", top: 6, right: 6, width: 18, height: 18, borderRadius: 9, backgroundColor: "rgba(34,34,34,.85)", alignItems: "center", justifyContent: "center" },
  upload: { height: 90, borderWidth: 1, borderColor: LINE, borderRadius: 8, alignItems: "center", justifyContent: "center", gap: 2 },
  uploadTitle: { fontSize: FONT.caption, color: "#555", marginTop: 2 }, uploadHint: { fontSize: FONT.micro, color: "#AAA" },
  settings: { gap: 10 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  check: { width: 14, height: 14, borderRadius: 3, borderWidth: 1, borderColor: "#BBB", alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: INK, borderColor: INK }, checkText: { fontSize: FONT.caption, color: "#444" },
  error: { fontSize: FONT.caption, color: RED },
  footer: { gap: 14, alignItems: "stretch" },
  black: { backgroundColor: INK, height: 54, borderRadius: 12, alignItems: "center", justifyContent: "center", boxShadow: "0px 4px 10px rgba(0,0,0,.2)" },
  blackText: { fontSize: FONT.body, color: "white", fontWeight: "500" },
  delete: { fontSize: FONT.caption, color: "#555", textDecorationLine: "underline", textAlign: "center" },
  shade: { flex: 1, backgroundColor: "rgba(0,0,0,.32)", justifyContent: "center", alignItems: "center", padding: 26 },
  dialog: { backgroundColor: "white", borderRadius: 15, padding: 22, width: "100%", maxWidth: 350, gap: 14 },
  dialogTitle: { fontSize: FONT.headline, fontWeight: "600", color: INK }, dialogCopy: { fontSize: FONT.secondary, color: "#555", lineHeight: 19 },
})
