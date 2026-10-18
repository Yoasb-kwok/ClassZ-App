import { useEffect, useRef, useState, type ReactNode } from "react"
import { ActivityIndicator, BackHandler, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType, type KeyboardTypeOptions } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import AsyncStorage from "@react-native-async-storage/async-storage"
import Feather from "@expo/vector-icons/Feather"
import { pickProfileImage } from "./pick-profile-image"
import { errorMessage } from "./api"
import { FONT } from "./typography"
import { CentreManagementFlow, OwnerCentreList, useOwnerBranches } from "./centre-management-screens"

const KAREN = require("../assets/figma/owner/karen.png")
const LOGO = require("../assets/figma/coach/schedule/centre-logo-lg.png")
type Support = "password" | "language" | "terms" | "contact"
type Page = "management" | "home" | "settings" | "account" | "accountEdit" | "setup" | "centres" | "calendar" | "notifications"
type Hours = { day: string; enabled: boolean; from: string; to: string }
type Account = { fullName: string; displayName: string; email: string; country: string; phone: string; hkid: string; avatar: string | null }
type CentreDraft = {
  legalName: string; displayName: string; address1: string; address2: string; city: string; region: string; phone: string; email: string
  registration: string; owner: string; shareConfirmed: boolean; termsConfirmed: boolean; category: string; languages: string[]; features: string[]
  description: string; photos: string[]; logo: string | null; hours: Hours[]; status: "draft" | "ready"
}
type DocumentPreview = { name: string; uri: string }
type Choice = { title: string; values: string[]; selected?: string; onSelect: (value: string) => void }
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
const FEATURES: { title: string; detail: string; icon: keyof typeof Feather.glyphMap }[] = [
  { title: "SEN inclusive", detail: "With diversity facilities and teaching for children with different learning needs", icon: "smile" },
  { title: "Small Class Size", detail: "Smaller class groups for more focused attention and interaction.", icon: "users" },
  { title: "Extra / Certificate Pathway", detail: "Supports recognised exams, graded levels, or certificate progression.", icon: "award" },
  { title: "Performance Opportunity", detail: "Offers chances to perform, showcase, compete, or present work.", icon: "mic" },
]
const blankCentre = (): CentreDraft => ({ legalName: "", displayName: "", address1: "", address2: "", city: "", region: "", phone: "", email: "", registration: "", owner: "", shareConfirmed: false, termsConfirmed: false, category: "", languages: ["Cantonese", "English"], features: [], description: "", photos: [], logo: null, hours: DAYS.map(day => ({ day, enabled: day === "Wednesday", from: "09:00 AM", to: "06:00 PM" })), status: "draft" })
const minutes = (time: string) => { const [clock, period] = time.split(" "); const [h, m] = clock.split(":").map(Number); return (h % 12 + (period === "PM" ? 12 : 0)) * 60 + m }
const toggle = (values: string[], value: string) => values.includes(value) ? values.filter(item => item !== value) : [...values, value]

function Button({ label, onPress, outline, busy }: { label: string; onPress: () => void; outline?: boolean; busy?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={busy} style={[s.button, outline && s.outline]} onPress={onPress}>{busy ? <ActivityIndicator color={outline ? "#222" : "#fff"} /> : <Text style={[s.buttonText, outline && s.outlineText]}>{label}</Text>}</Pressable>
}
function Field({ label, value, onChange, multiline, keyboard, readOnly, maxLength }: { label: string; value: string; onChange?: (value: string) => void; multiline?: boolean; keyboard?: KeyboardTypeOptions; readOnly?: boolean; maxLength?: number }) {
  return <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor="#A5A5A5" value={value} onChangeText={onChange} editable={!readOnly} keyboardType={keyboard} autoCapitalize={keyboard === "email-address" ? "none" : "sentences"} multiline={multiline} maxLength={maxLength} style={[s.field, multiline && s.multiline, readOnly && s.readOnly]} />
}
function Select({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.select}><Text style={[s.fieldText, !value && s.muted]}>{value || label}</Text><Feather name="chevron-down" size={14} color="#8E8E8E" /></Pressable>
}
function Check({ checked, onPress, children }: { checked: boolean; onPress: () => void; children: ReactNode }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onPress} style={s.checkRow}><View style={[s.checkbox, checked && s.checked]}>{checked && <Feather name="check" color="white" size={11} />}</View><View style={s.flex}>{typeof children === "string" ? <Text style={s.small}>{children}</Text> : children}</View></Pressable>
}
function Avatar({ source, centre, onPress, large }: { source: ImageSourcePropType; centre?: boolean; onPress?: () => void; large?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={centre ? "Change centre logo" : "Change account photo"} onPress={onPress} disabled={!onPress} style={[s.avatarWrap, large && s.avatarLarge]}><Image source={source} style={s.avatar} resizeMode="contain" />{onPress && <View style={s.photoBadge}><Feather name="camera" size={12} color="#fff" /></View>}</Pressable>
}

/** The owner's onboarding draft is separate from the live Parent and Coach data. */
export function CentreOwnerFlow({ name, email, onSignOut, onSupport }: { name: string; email: string; onSignOut: () => Promise<void>; onSupport: (target: Support) => void }) {
  const storageKey = `classz.centre-owner.v1:${email.toLowerCase()}`
  const branchStore = useOwnerBranches(email)
  const [managementStart, setManagementStart] = useState<"manage" | "schedule">("manage")
  const [branchId, setBranchId] = useState("1234567890C")
  const manageBranch = (id: string) => { setManagementStart("manage"); setBranchId(id); go("management") }
  const [page, setPage] = useState<Page>("home")
  const [tab, setTab] = useState<"growth" | "centre">("growth")
  const [step, setStep] = useState(0)
  const [account, setAccount] = useState<Account>({ fullName: name || "Karen", displayName: name || "Karen", email, country: "+852", phone: "", hkid: "", avatar: null })
  const [edit, setEdit] = useState(account)
  const [centre, setCentre] = useState<CentreDraft>(blankCentre)
  const [documents, setDocuments] = useState<{ certificate?: DocumentPreview; hkid?: DocumentPreview }>({})
  const [bank, setBank] = useState({ name: "", holder: "", code: "", branch: "", number: "" })
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [choice, setChoice] = useState<Choice | null>(null)
  const [timePicker, setTimePicker] = useState<{ day: string; part: "from" | "to" } | null>(null)
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [joinedAt, setJoinedAt] = useState("")
  const [sessionExpired, setSessionExpired] = useState(false)
  const scroll = useRef<ScrollView>(null)
  const alive = useRef(true)
  const history = useRef<Page[]>([])
  const dirty = !!centre.legalName || !!centre.registration || !!centre.description
  const go = (next: Page) => { if (next === "home") history.current = []; else if (next !== page) history.current.push(page); setError(""); setPage(next) }
  const back = () => { setError(""); if (page === "setup" && step > 0) setStep(v => v - 1); else setPage(history.current.pop() || "home") }
  useEffect(() => {
    alive.current = true
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!alive.current || !raw) return
      const saved = JSON.parse(raw)
      if (saved.account) setAccount(old => ({ ...old, ...saved.account, email }))
      if (saved.centre) setCentre({ ...blankCentre(), ...saved.centre })
      if (saved.joinedAt) setJoinedAt(saved.joinedAt)
    }).catch(() => { if (alive.current) setError("Couldn't load your saved draft. Please try reopening the app.") }).finally(() => { if (alive.current) setReady(true) })
    return () => { alive.current = false }
  }, [storageKey])
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }) }, [page, step])
  useEffect(() => { if (error) scroll.current?.scrollToEnd({ animated: true }) }, [error])
  useEffect(() => { const sub = BackHandler.addEventListener("hardwareBackPress", () => { if (page === "home") return false; back(); return true }); return () => sub.remove() }, [page, step])
  const persist = async (nextAccount = account, nextCentre = centre) => {
    // Identity documents, HKID and bank details stay in memory, outside AsyncStorage.
    const { hkid: _hkid, ...safeAccount } = nextAccount
    const { registration: _registration, ...safeCentre } = nextCentre
    await AsyncStorage.setItem(storageKey, JSON.stringify({ account: safeAccount, centre: safeCentre, joinedAt }))
  }
  const change = (patch: Partial<CentreDraft>) => setCentre(old => ({ ...old, ...patch, status: "draft" }))
  const choose = (title: string, values: string[], selected: string, onSelect: (value: string) => void) => setChoice({ title, values, selected, onSelect })
  const accountPhoto = async () => { try { const result = await pickProfileImage(); if (result) { setEdit(old => ({ ...old, avatar: result.dataUrl })); if (page !== "accountEdit") { const updated = { ...account, avatar: result.dataUrl }; await persist(updated); setAccount(updated) } } } catch (e) { setError(errorMessage(e)) } }
  const centreImage = async (target: "logo" | "photos" | "certificate" | "hkid") => {
    setError("")
    try {
      const result = await pickProfileImage({ crop: target === "logo" })
      if (!result) return
      const bytes = Math.floor((result.dataUrl.split(",")[1]?.length || 0) * 3 / 4)
      if (bytes > 5 * 1024 * 1024) throw new Error("Please choose an image smaller than 5MB.")
      if (target === "logo") change({ logo: result.dataUrl })
      else if (target === "photos") { if (centre.photos.length >= 10) throw new Error("You can add up to 10 centre photos."); change({ photos: [...centre.photos, result.dataUrl] }) }
      else setDocuments(old => ({ ...old, [target]: { name: target === "hkid" ? "HKID photo selected" : "Registration certificate selected", uri: result.preview } }))
    } catch (e) { setError(errorMessage(e)) }
  }
  const validate = () => {
    const required = (value: string, label: string) => { if (!value.trim()) throw new Error(`Please enter ${label}.`) }
    if (step === 0) {
      required(centre.legalName, "the legal name"); required(centre.displayName, "the display name"); required(centre.address1, "the centre address"); required(centre.city, "the city"); required(centre.region, "the region"); required(centre.phone, "the centre phone number")
      if (!/^[+\d ()-]{8,20}$/.test(centre.phone)) throw new Error("Please enter a valid centre phone number.")
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(centre.email)) throw new Error("Please enter a valid centre email address.")
    } else if (step === 1) {
      required(centre.registration, "the business registration number"); required(centre.owner, "the owner's full name")
      if (!centre.shareConfirmed || !centre.termsConfirmed) throw new Error("Please confirm both declarations to continue.")
    } else if (step === 2) {
      required(centre.category, "the centre category"); if (!centre.languages.length) throw new Error("Please select at least one teaching language.")
    } else if (step === 3) {
      required(centre.description, "the centre description")
      if (centre.description.trim().split(/\s+/).length > 250) throw new Error("Keep the description within 250 words.")
      if (!centre.hours.some(day => day.enabled)) throw new Error("Please set at least one opening day.")
      const invalid = centre.hours.find(day => day.enabled && minutes(day.from) >= minutes(day.to))
      if (invalid) throw new Error(`${invalid.day}: closing time must be after opening time.`)
    } else {
      required(bank.name, "the bank"); required(bank.holder, "the account holder's name")
      if (!/^\d{3}$/.test(bank.code) || !/^\d{3}$/.test(bank.branch)) throw new Error("Bank and branch codes must each have 3 digits.")
      if (!/^\d{6,16}$/.test(bank.number.replace(/[ -]/g, ""))) throw new Error("Please enter a valid bank account number.")
      if (!documents.certificate || !documents.hkid) { setStep(1); throw new Error("Please select the registration certificate and HKID photo before completing your centre profile.") }
    }
  }
  const next = async () => {
    setError(""); setSaving(true)
    try {
      validate()
      const updated: CentreDraft = { ...centre, status: step === 4 ? "ready" : "draft" }
      await persist(account, updated)
      if (step < 4) setStep(old => old + 1)
      else { setCentre(updated); setTab("centre"); go("home"); setMessage("Your centre profile draft is ready. It has been saved on this device. Verification and bank details have not been submitted.") }
    } catch (e) { setError(errorMessage(e)) } finally { setSaving(false) }
  }
  const saveAccount = async () => {
    setError(""); setSaving(true)
    try {
      if (!edit.fullName.trim() || !edit.displayName.trim()) throw new Error("Please enter your full name and display name.")
      if (edit.phone && !/^[\d ()-]{6,20}$/.test(edit.phone)) throw new Error("Please enter a valid phone number.")
      await persist(edit); setAccount(edit); back()
    } catch (e) { setError(errorMessage(e)) } finally { setSaving(false) }
  }
  const row = (label: string, icon: keyof typeof Feather.glyphMap, onPress: () => void) => <Pressable key={label} accessibilityRole="button" onPress={onPress} style={s.row}><Feather name={icon} size={15} color="#555" /><Text style={s.rowLabel}>{label}</Text><Feather name="chevron-right" size={16} color="#999" /></Pressable>
  const title = page === "settings" ? "Settings" : page === "account" || page === "accountEdit" ? "My Account" : page === "setup" ? "Centre Profile" : page === "centres" ? "Centre Profile" : page === "calendar" ? "Schedule" : "Notifications"
  if (ready && page === "management") {
    const branch = branchStore.branches.find(item => item.id === branchId)
    if (branch) return <CentreManagementFlow start={managementStart} branch={branch} onBack={() => { setTab("centre"); go("home") }} onUpdate={patch => branchStore.update(branch.id, patch)} onAccount={() => go("account")} onSupport={onSupport} />
  }
  if (!ready || !branchStore.loaded) return <SafeAreaView style={s.screen}><ActivityIndicator style={s.loading} /></SafeAreaView>
  return <SafeAreaView style={s.screen} edges={["top", "bottom"]}><KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    {page === "home" ? <View style={s.homeHeader}><Pressable accessibilityRole="button" accessibilityLabel="Open My Account" onPress={() => go("account")}><Image source={account.avatar ? { uri: account.avatar } : KAREN} style={s.headerAvatar} /></Pressable><View style={s.flex}><Text style={s.welcome}>Welcome back,</Text><Text style={s.headerName}>{account.displayName}{account.displayName.endsWith("!") ? "" : "!"}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => go("notifications")} style={s.headerIcon}><Feather name="bell" size={18} color="#858585" /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => go("settings")} style={s.headerIcon}><Feather name="settings" size={18} color="#858585" /></Pressable></View> : <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" style={s.back} onPress={back}><Feather name="arrow-left" size={18} color="#888" /></Pressable><Text style={s.title}>{title}</Text><View style={s.backSpacer} /></View>}
    {page === "home" && <View style={s.tabs}>{(["growth", "centre"] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: tab === value }} onPress={() => { setTab(value); setError("") }} style={[s.tab, value === tab && s.tabActive]}><Text style={s.tabText}>{value === "growth" ? "Business Growth" : "Centre Profile"}</Text></Pressable>)}</View>}
    <ScrollView ref={scroll} style={s.flex} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, page === "setup" && s.setupContent]}>
      {page === "home" && (tab === "growth" ? <>
        <View style={s.metrics}><View style={s.metric}><View style={s.metricChange}><Feather name="trending-up" size={12} color="#999" /><Text style={s.micro}>0%</Text></View><Text style={s.metricNumber}>0 HKD</Text><Text style={s.metricCaption}>Total Monthly{"\n"}Revenue Change</Text></View><View style={s.metric}><View style={s.metricChange}><Feather name="trending-up" size={12} color="#999" /><Text style={s.micro}>0%</Text></View><Text style={s.metricNumber}>0</Text><Text style={s.metricCaption}>Total Monthly{"\n"}Student Activity</Text></View></View>
        <View style={s.chart}><View style={s.chartHeading}><Text style={s.body}>Total Revenue</Text><Pressable accessibilityRole="button" accessibilityLabel="Revenue year" onPress={() => choose("Year", [0, 1, 2, 3].map(n => String(new Date().getFullYear() - n)), year, setYear)} style={s.year}><Text style={s.small}>{year}</Text><Feather name="chevron-down" size={12} /></Pressable></View><Text style={s.revenue}>HK$0.00</Text><View style={s.graph}>{[2000, 1600, 1200, 800, 400, 0].map(n => <View style={s.graphLine} key={n}><Text style={s.graphLabel}>{n === 0 ? "$0" : `$${n.toLocaleString()}`}</Text><View style={s.gridLine} /></View>)}</View><View style={s.months}>{["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"].map(month => <Text key={month} style={s.graphLabel}>{month}</Text>)}</View></View>
      </> : <><OwnerCentreList branches={branchStore.branches} onManage={manageBranch} onAdd={branchStore.add} onRestore={id => branchStore.update(id, { deleted: false })} /><View style={[s.centreCard, { marginTop: 24 }]}><Text style={s.status}>{centre.status === "ready" ? "Ready for review" : "Filling…"}</Text><Pressable accessibilityRole="button" accessibilityLabel="Set up centre profile" onPress={() => { setStep(0); go("setup") }} style={s.setupCard}>{centre.status === "ready" && <Image source={centre.logo ? { uri: centre.logo } : LOGO} style={s.centreThumb} />}<Text style={s.body}>{centre.status === "ready" ? centre.displayName : "Setting up centre profile"}</Text>{dirty && <Text style={s.smallMuted}>{centre.status === "ready" ? "Draft saved · continue editing" : "Continue your saved draft"}</Text>}</Pressable></View></>)}
      {(page === "account" || page === "accountEdit" || page === "settings") && <View style={s.portrait}><Avatar source={(page === "accountEdit" ? edit.avatar : account.avatar) ? { uri: (page === "accountEdit" ? edit.avatar : account.avatar)! } : KAREN} large onPress={page === "account" ? undefined : accountPhoto} /><Text style={s.portraitName}>{page === "accountEdit" ? edit.displayName : account.displayName}</Text></View>}
      {page === "settings" && <><Text style={s.section}>Profile</Text>{row("My account", "user", () => go("account"))}<View style={s.rule} /><Text style={s.section}>Preference</Text>{row("Language", "globe", () => onSupport("language"))}<View style={s.rule} /><Text style={s.section}>Privacy</Text>{row("Change password", "lock", () => onSupport("password"))}{row("Terms & Conditions", "file-text", () => onSupport("terms"))}<View style={s.rule} /><Text style={s.section}>Assistance</Text>{row("Help centre", "help-circle", () => onSupport("contact"))}{row("Contact us", "mail", () => onSupport("contact"))}{row("Report", "info", () => onSupport("contact"))}<View style={s.logout}><Button label="Log Out" onPress={() => { setSessionExpired(true); onSignOut().catch(e => { setSessionExpired(false); setError(errorMessage(e)) }) }} busy={sessionExpired} /><Pressable accessibilityRole="button" style={s.delete} onPress={() => setMessage("Please contact ClassZ support to request account deletion. Your account has not been deleted.")}><Text style={s.deleteText}>Delete account</Text></Pressable></View></>}
      {page === "account" && <><View style={s.infoRow}><Text style={s.small}>Referral code</Text><Text style={s.smallMuted}>—</Text></View><View style={s.rule} /><View style={s.infoRow}><Text style={s.small}>Joined ClassZ since</Text><Text style={s.smallMuted}>{joinedAt ? new Date(joinedAt).toLocaleDateString("en-GB") : "—"}</Text></View><View style={s.infoRow}><Text style={s.small}>Your information</Text><Pressable accessibilityRole="button" accessibilityLabel="Edit your information" onPress={() => { setEdit(account); go("accountEdit") }}><Text style={s.editLink}>Edit</Text></Pressable></View><View style={s.fields}><ReadField label="Full name" value={account.fullName} /><ReadField label="Display name" value={account.displayName} /><View style={s.two}><View style={s.countryReadonly}><ReadField label="Country" value={account.country} /></View><View style={s.flex}><ReadField label="Phone" value={account.phone} /></View></View><ReadField label="Email address" value={account.email} /><ReadField label="HKID" value={account.hkid ? "••••" + account.hkid.slice(-3) : ""} /></View></>}
      {page === "accountEdit" && <View style={s.fields}><LabelField label="Full name" value={edit.fullName} onChange={fullName => setEdit(old => ({ ...old, fullName }))} /><LabelField label="Display name" value={edit.displayName} onChange={displayName => setEdit(old => ({ ...old, displayName }))} /><View style={s.two}><View style={s.countryReadonly}><Select label="Country code" value={edit.country} onPress={() => choose("Country code", ["+852", "+853", "+86", "+886", "+65"], edit.country, country => setEdit(old => ({ ...old, country })))} /></View><View style={s.flex}><LabelField label="Phone" keyboard="phone-pad" value={edit.phone} onChange={phone => setEdit(old => ({ ...old, phone }))} /></View></View><LabelField label="Email address" value={edit.email} readOnly /><LabelField label="HKID" value={edit.hkid} onChange={hkid => setEdit(old => ({ ...old, hkid }))} /></View>}
      {page === "setup" && <><View style={s.setupPortrait}><Avatar centre source={centre.logo ? { uri: centre.logo } : LOGO} onPress={() => centreImage("logo")} /></View>
        {step === 0 && <View style={s.fields}>{([ ["legalName", "Legal name"], ["displayName", "Display name"], ["address1", "Address line 1"], ["address2", "Address line 2"] ] as const).map(([key, label]) => <Field key={key} label={label} value={centre[key]} onChange={value => change({ [key]: value })} />)}<View style={s.two}><View style={s.flex}><Field label="City" value={centre.city} onChange={city => change({ city })} /></View><View style={s.flex}><Select label="Region" value={centre.region} onPress={() => choose("Region", ["Hong Kong Island", "Kowloon", "New Territories", "Outlying Islands"], centre.region, region => change({ region }))} /></View></View><Field label="Centre phone number" value={centre.phone} keyboard="phone-pad" onChange={phone => change({ phone })} /><Field label="Centre Email address" value={centre.email} keyboard="email-address" onChange={email => change({ email })} /></View>}
        {step === 1 && <View style={s.fields}><Field label="Business registration number" value={centre.registration} onChange={registration => change({ registration })} /><Upload title="Business registration certificate" detail="Max file size up to 5MB" selected={documents.certificate?.name} onPress={() => centreImage("certificate")} /><Upload title="HKID card" detail="Max file size up to 5MB" selected={documents.hkid?.name} onPress={() => centreImage("hkid")} /><LabelField label="Ownership" placeholder="Full name" value={centre.owner} onChange={owner => change({ owner })} /><Check checked={centre.shareConfirmed} onPress={() => change({ shareConfirmed: !centre.shareConfirmed })}>I confirm that I own at least 25% of the company</Check><Check checked={centre.termsConfirmed} onPress={() => change({ termsConfirmed: !centre.termsConfirmed })}>I confirm that all of the company's owners agree to ClassZ terms and conditions</Check><Pressable accessibilityRole="button" onPress={() => onSupport("terms")}><Text style={s.termsLink}>ClassZ terms and conditions</Text></Pressable></View>}
        {step === 2 && <View style={s.fields}><Text style={s.smallMuted}>Centre category</Text><Select label="Please select" value={centre.category} onPress={() => choose("Centre category", ["Art", "Music", "STEM", "Academic", "Sports", "Others"], centre.category, category => change({ category }))} /><Text style={s.smallMuted}>Teaching language</Text><View style={s.chips}>{centre.languages.map(language => <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${language}`} key={language} onPress={() => change({ languages: toggle(centre.languages, language) })} style={s.chip}><Text style={s.small}>{language}</Text><Feather name="x" size={12} color="#AAA" /></Pressable>)}<Pressable accessibilityRole="button" accessibilityLabel="Add teaching language" onPress={() => choose("Teaching language", ["Cantonese", "English", "Mandarin", "Japanese", "Korean", "French", "Spanish"].filter(item => !centre.languages.includes(item)), "", language => change({ languages: [...centre.languages, language] }))}><Feather name="plus" size={18} color="#888" /></Pressable></View><Text style={s.smallMuted}>Additional information</Text>{FEATURES.map(feature => <Check key={feature.title} checked={centre.features.includes(feature.title)} onPress={() => change({ features: toggle(centre.features, feature.title) })}><View style={s.feature}><Feather name={feature.icon} size={22} color="#888" /><View style={s.flex}><Text style={s.small}>{feature.title}</Text><Text style={s.featureDetail}>{feature.detail}</Text></View></View></Check>)}</View>}
        {step === 3 && <View style={s.fields}><LabelField label="Description" placeholder="No more than 250 words" multiline value={centre.description} onChange={description => change({ description })} /><Upload title="Centre photos" detail="Max file size up to 5MB" selected={centre.photos.length ? `${centre.photos.length} / 10 photos selected` : undefined} onPress={() => centreImage("photos")} />{!!centre.photos.length && <View style={s.photoGrid}>{centre.photos.map((photo, index) => <Pressable accessibilityRole="button" accessibilityLabel={`Remove centre photo ${index + 1}`} key={index} onPress={() => change({ photos: centre.photos.filter((_, i) => i !== index) })}><Image source={{ uri: photo }} style={s.thumbnail} /><View style={s.removePhoto}><Feather name="x" size={12} color="white" /></View></Pressable>)}</View>}<Text style={s.smallMuted}>Opening hours</Text>{centre.hours.map(day => <View key={day.day} style={s.hours}><View style={s.dayRow}><Text style={[s.small, !day.enabled && s.disabledDay]}>{day.day}</Text><Pressable accessibilityRole="switch" accessibilityState={{ checked: day.enabled }} accessibilityLabel={`${day.day} opening hours`} onPress={() => change({ hours: centre.hours.map(item => item.day === day.day ? { ...item, enabled: !item.enabled } : item) })} style={[s.hoursSwitch, day.enabled && s.hoursSwitchOn]}><View style={[s.hoursSwitchKnob, day.enabled && s.hoursSwitchKnobOn]} /></Pressable></View>{day.enabled && <View style={s.times}><TimeField label={`${day.day} opening time`} value={day.from} onPress={() => setTimePicker({ day: day.day, part: "from" })} /><Text style={s.small}>–</Text><TimeField label={`${day.day} closing time`} value={day.to} onPress={() => setTimePicker({ day: day.day, part: "to" })} /></View>}{timePicker?.day === day.day && day.enabled && <InlineTimePicker value={day[timePicker.part]} onChange={value => change({ hours: centre.hours.map(item => item.day === day.day ? { ...item, [timePicker.part]: value } : item) })} onClose={() => setTimePicker(null)} />}</View>)}</View>}
        {step === 4 && <View style={s.fields}><Select label="Bank" value={bank.name} onPress={() => choose("Bank", ["HSBC", "Hang Seng Bank", "Bank of China (Hong Kong)", "Standard Chartered", "Bank of East Asia", "DBS Bank", "Citibank", "Other"], bank.name, name => setBank(old => ({ ...old, name })))} /><Field label="Account holder's name" value={bank.holder} onChange={holder => setBank(old => ({ ...old, holder }))} /><View style={s.two}><View style={s.flex}><Field label="Bank Code" value={bank.code} keyboard="number-pad" maxLength={3} onChange={code => setBank(old => ({ ...old, code: code.replace(/\D/g, "") }))} /></View><View style={s.flex}><Field label="Branch Code" value={bank.branch} keyboard="number-pad" maxLength={3} onChange={branch => setBank(old => ({ ...old, branch: branch.replace(/\D/g, "") }))} /></View></View><Field label="Account number" value={bank.number} keyboard="number-pad" maxLength={20} onChange={number => setBank(old => ({ ...old, number }))} /></View>}
      </>}
      {page === "centres" && <><Text style={s.section}>Your centre</Text><Pressable accessibilityRole="button" onPress={() => { setTab("centre"); go("home") }} style={s.setupCard}><Image source={centre.logo ? { uri: centre.logo } : LOGO} style={s.centreThumb} /><Text style={s.body}>{centre.displayName || "Set up centre profile"}</Text></Pressable></>}
      {page === "calendar" && <View style={s.empty}><Feather name="calendar" size={32} color="#BBB" /><Text style={s.section}>No classes scheduled</Text><Text style={s.smallMuted}>Complete your centre profile to get started.</Text><Button label="Centre Profile" onPress={() => { setTab("centre"); go("home") }} outline /></View>}
      {page === "notifications" && <View style={s.empty}><Feather name="bell" size={32} color="#BBB" /><Text style={s.section}>No notifications yet</Text><Text style={s.smallMuted}>Your centre updates will appear here.</Text></View>}
      {!!branchStore.storageError && <Text accessibilityRole="alert" style={s.error}>{branchStore.storageError}</Text>}
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </ScrollView>
    {(page === "setup" || page === "accountEdit") && <View style={s.footer}><Button label={page === "accountEdit" ? "Save" : step === 4 ? "Create" : "Next"} onPress={page === "accountEdit" ? saveAccount : next} busy={saving} /></View>}
    {page === "home" && <View style={s.bottomNav}>{([{ icon: "home", label: "Business Growth", onPress: () => setTab("growth"), active: tab === "growth" }, { icon: "search", label: "Centres", onPress: () => go("centres") }, { icon: "calendar", label: "Schedule", onPress: () => { setManagementStart("schedule"); setBranchId(branchStore.branches.find(branch => !branch.deleted)?.id || branchId); go("management") } }, { icon: "bar-chart-2", label: "Revenue", onPress: () => setTab("growth") }, { icon: "user", label: "My Account", onPress: () => go("account") }] as const).map(item => <Pressable accessibilityRole="button" accessibilityLabel={item.label} key={item.label} onPress={item.onPress} style={s.navItem}><Feather name={item.icon} size={21} color={"active" in item && item.active ? "#0ABAB5" : "#C5C5C5"} /></Pressable>)}</View>}
    <Modal visible={!!choice} transparent animationType="fade" onRequestClose={() => setChoice(null)}><View style={s.shade}><View style={s.dialog}><View style={s.dialogHeader}><Text style={s.section}>{choice?.title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close options" onPress={() => setChoice(null)}><Feather name="x" size={20} /></Pressable></View><ScrollView>{choice?.values.map(value => <Pressable accessibilityRole="button" key={value} style={s.option} onPress={() => { choice.onSelect(value); setChoice(null) }}><Text style={s.body}>{value}</Text>{choice.selected === value && <Feather name="check" size={18} />}</Pressable>)}</ScrollView></View></View></Modal>

    <Modal visible={!!message} transparent animationType="fade" onRequestClose={() => setMessage("")}><View style={s.shade}><View style={s.dialog}><Text style={s.message}>{message}</Text><Button label="OK" onPress={() => setMessage("")} /></View></View></Modal>
  </KeyboardAvoidingView></SafeAreaView>
}

function ReadField({ label, value }: { label: string; value: string }) { return <View style={s.labelField}><Text style={s.fieldLabel}>{label}</Text><Text style={s.readValue}>{value || "—"}</Text></View> }
function LabelField({ label, value, placeholder, onChange, readOnly, keyboard, multiline }: { label: string; value: string; placeholder?: string; onChange?: (value: string) => void; readOnly?: boolean; keyboard?: KeyboardTypeOptions; multiline?: boolean }) { return <View style={[s.labelField, multiline && s.descriptionField]}><Text style={s.fieldLabel}>{label}</Text><TextInput accessibilityLabel={label} placeholder={placeholder || label} placeholderTextColor="#AAA" value={value} onChangeText={onChange} editable={!readOnly} multiline={multiline} keyboardType={keyboard} style={[s.labelInput, multiline && s.descriptionInput]} /></View> }
function Upload({ title, detail, selected, onPress }: { title: string; detail: string; selected?: string; onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityLabel={title} style={s.upload} onPress={onPress}><Feather name={selected ? "check-circle" : "upload-cloud"} size={19} color={selected ? "#333" : "#AAA"} /><Text style={s.uploadLabel}>{selected || title}</Text><Text style={s.micro}>{detail}</Text></Pressable> }
function TimeField({ label, value, onPress }: { label: string; value: string; onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityLabel={label} style={s.timeField} onPress={onPress}><Text style={s.small}>{value}</Text><Feather name="chevron-down" size={12} color="#999" /></Pressable> }

function InlineTimePicker({ value, onChange, onClose }: { value: string; onChange: (value: string) => void; onClose: () => void }) {
  const columnsRef = useRef<Array<ScrollView | null>>([])
  const [clock, period] = value.split(" ")
  const [hour, minute] = clock.split(":")
  const columns = [Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")), ["00", "15", "30", "45"], ["AM", "PM"]]
  const current = [hour, minute, period]
  return <View style={s.inlinePicker}><View style={s.pickerColumns}>{columns.map((values, column) => <ScrollView key={column} ref={node => { columnsRef.current[column] = node }} onLayout={() => columnsRef.current[column]?.scrollTo({ y: Math.max(0, values.indexOf(current[column]) - 1) * 30, animated: false })} nestedScrollEnabled style={s.pickerColumn} showsVerticalScrollIndicator={false}>{values.map(item => <Pressable accessibilityRole="button" accessibilityLabel={`${["Hour", "Minute", "Period"][column]} ${item}`} key={item} style={[s.pickerCell, item === current[column] && s.pickerSelected]} onPress={() => { const next = [...current]; next[column] = item; onChange(`${next[0]}:${next[1]} ${next[2]}`) }}><Text style={[s.small, item !== current[column] && s.muted]}>{item}</Text></Pressable>)}</ScrollView>)}</View><Pressable accessibilityRole="button" accessibilityLabel="Done selecting time" onPress={onClose} style={s.pickerDone}><Feather name="chevron-up" size={15} color="#AAA" /></Pressable></View>
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFF" }, flex: { flex: 1 }, loading: { flex: 1 }, content: { padding: 20, paddingBottom: 28 }, setupContent: { paddingTop: 5 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, height: 64 }, back: { width: 34, height: 34, backgroundColor: "#F0F0F0", borderRadius: 18, alignItems: "center", justifyContent: "center" }, backSpacer: { width: 34 }, title: { fontSize: FONT.headerTitle, fontWeight: "400", color: "#111" },
  homeHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 }, headerAvatar: { width: 44, height: 44, borderRadius: 23 }, welcome: { fontSize: FONT.caption, color: "#999" }, headerName: { fontSize: FONT.headline, color: "#222", fontWeight: "600", marginTop: 2 }, headerIcon: { padding: 7 },
  tabs: { flexDirection: "row", padding: 3, marginHorizontal: 20, borderWidth: 1, borderColor: "#EEE", borderRadius: 22, backgroundColor: "#FAFAFA" }, tab: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 20 }, tabActive: { backgroundColor: "#FFF", boxShadow: "0px 2px 5px rgba(0,0,0,0.12)" }, tabText: { fontSize: FONT.secondary, color: "#222" },
  metrics: { flexDirection: "row", gap: 14 }, metric: { flex: 1, padding: 18, borderRadius: 10, backgroundColor: "#FFF", boxShadow: "0px 3px 15px rgba(0,0,0,0.09)" }, metricChange: { flexDirection: "row", gap: 4, alignItems: "center", marginBottom: 17 }, metricNumber: { fontSize: FONT.heading, color: "#222", marginBottom: 6 }, metricCaption: { fontSize: FONT.caption, lineHeight: 17, color: "#888" },
  chart: { padding: 18, marginTop: 20, backgroundColor: "#FFF", borderRadius: 12, boxShadow: "0px 4px 16px rgba(0,0,0,0.09)" }, chartHeading: { flexDirection: "row", alignItems: "center", gap: 10 }, year: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#F5F5F5", padding: 5, borderRadius: 14 }, revenue: { fontSize: FONT.heading, color: "#111", marginTop: 6 }, graph: { height: 210, justifyContent: "space-between", marginTop: 20 }, graphLine: { flexDirection: "row", alignItems: "center", gap: 10 }, graphLabel: { fontSize: FONT.micro, color: "#AAA", minWidth: 30 }, gridLine: { height: 1, flex: 1, backgroundColor: "#F5F5F5" }, months: { flexDirection: "row", justifyContent: "space-between", paddingLeft: 40, paddingTop: 12 },
  centreCard: { backgroundColor: "#FFF", padding: 16, borderRadius: 10, boxShadow: "0px 3px 15px rgba(0,0,0,0.08)" }, status: { fontSize: FONT.caption, color: "#0ABAB5", textAlign: "center", paddingBottom: 14 }, setupCard: { minHeight: 64, padding: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#FBFBFB", borderRadius: 8, gap: 9, boxShadow: "0px 2px 5px rgba(0,0,0,0.07)" }, centreThumb: { width: 48, height: 48, borderRadius: 24 },
  portrait: { alignItems: "center", paddingTop: 6, paddingBottom: 28, gap: 8 }, avatarWrap: { width: 102, height: 102, position: "relative" }, avatarLarge: { width: 120, height: 120 }, avatar: { width: "100%", height: "100%", borderRadius: 70 }, photoBadge: { position: "absolute", right: 2, bottom: 7, backgroundColor: "#292929", width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: "#FFF", justifyContent: "center", alignItems: "center" }, portraitName: { fontSize: FONT.body, color: "#222" }, setupPortrait: { alignItems: "center", paddingBottom: 32, paddingTop: 10 },
  fields: { gap: 16 }, field: { minHeight: 49, borderWidth: 1, borderColor: "#BDBDBD", borderRadius: 7, padding: 12, fontSize: FONT.secondary, color: "#222", backgroundColor: "#FFF" }, multiline: { minHeight: 100, textAlignVertical: "top" }, readOnly: { backgroundColor: "#FAFAFA" }, fieldText: { fontSize: FONT.secondary, color: "#222", flex: 1 }, muted: { color: "#AAA" }, select: { borderWidth: 1, borderColor: "#BDBDBD", borderRadius: 7, minHeight: 49, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 }, two: { flexDirection: "row", gap: 12, alignItems: "stretch" }, countryReadonly: { width: 88 }, labelField: { borderWidth: 1, borderColor: "#BDBDBD", borderRadius: 7, paddingHorizontal: 12, paddingVertical: 9, minHeight: 54 }, fieldLabel: { fontSize: FONT.micro, color: "#999", marginBottom: 4 }, labelInput: { fontSize: FONT.secondary, color: "#222", padding: 0, minHeight: 22 }, readValue: { fontSize: FONT.secondary, color: "#222", minHeight: 19 }, descriptionField: { minHeight: 100 }, descriptionInput: { minHeight: 64, textAlignVertical: "top" },
  button: { backgroundColor: "#090909", minHeight: 49, borderRadius: 7, justifyContent: "center", alignItems: "center", paddingHorizontal: 18 }, buttonText: { fontSize: FONT.body, color: "#FFF", fontWeight: "500" }, outline: { backgroundColor: "#FFF", borderWidth: 1, borderColor: "#BBB" }, outlineText: { color: "#222" }, footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 15, backgroundColor: "white" },
  body: { fontSize: FONT.body, color: "#333" }, small: { fontSize: FONT.caption, color: "#555", lineHeight: 17 }, smallMuted: { fontSize: FONT.caption, color: "#AAA", lineHeight: 18 }, micro: { fontSize: FONT.micro, color: "#AAA" }, section: { fontSize: FONT.body, fontWeight: "500", color: "#222", marginBottom: 10 }, row: { flexDirection: "row", alignItems: "center", minHeight: 43, gap: 12 }, rowLabel: { flex: 1, fontSize: FONT.secondary, color: "#555" }, rule: { height: 1, backgroundColor: "#F0F0F0", marginVertical: 18 }, logout: { marginTop: 28, paddingHorizontal: 30 }, delete: { alignSelf: "center", padding: 14 }, deleteText: { fontSize: FONT.micro, color: "#AAA", textDecorationLine: "underline" }, infoRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 17 }, editLink: { fontSize: FONT.caption, color: "#999", textDecorationLine: "underline" },
  upload: { borderWidth: 1, borderColor: "#BDBDBD", borderRadius: 7, alignItems: "center", justifyContent: "center", minHeight: 101, padding: 14, gap: 3 }, uploadLabel: { fontSize: FONT.caption, color: "#999", textAlign: "center" }, checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 }, checkbox: { width: 14, height: 14, borderWidth: 1, borderColor: "#BDBDBD", borderRadius: 3, marginTop: 2 }, checked: { backgroundColor: "#333", borderColor: "#333" }, feature: { flexDirection: "row", gap: 12 }, featureDetail: { fontSize: FONT.micro, color: "#999", lineHeight: 15 }, termsLink: { fontSize: FONT.caption, color: "#777", textDecorationLine: "underline" }, chips: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }, chip: { flexDirection: "row", gap: 6, paddingVertical: 4, paddingHorizontal: 9, borderWidth: 1, borderColor: "#DDD", borderRadius: 20, alignItems: "center" },
  hours: { gap: 8, paddingBottom: 10 }, dayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 30 }, disabledDay: { color: "#BDBDBD" }, switch: { transform: [{ scale: 0.65 }], transformOrigin: "right center" }, times: { flexDirection: "row", gap: 10, alignItems: "center" }, timeField: { flex: 1, borderWidth: 1, borderColor: "#BBB", paddingHorizontal: 10, height: 36, borderRadius: 6, alignItems: "center", justifyContent: "space-between", flexDirection: "row" }, photoGrid: { flexDirection: "row", gap: 10, flexWrap: "wrap" }, thumbnail: { width: 70, height: 60, borderRadius: 5 }, removePhoto: { position: "absolute", right: 0, top: 0, backgroundColor: "#333", borderRadius: 8 },
  bottomNav: { height: 60, flexDirection: "row", borderTopWidth: 1, borderColor: "#F3F3F3", backgroundColor: "#FFF" }, navItem: { flex: 1, alignItems: "center", justifyContent: "center" }, empty: { paddingTop: 80, alignItems: "center", gap: 18 }, error: { fontSize: FONT.secondary, color: "#C13737", marginTop: 20, lineHeight: 20 },
  hoursSwitch: { width: 30, height: 17, borderRadius: 10, backgroundColor: "#E5E5E5", padding: 2 }, hoursSwitchOn: { backgroundColor: "#292929" }, hoursSwitchKnob: { width: 13, height: 13, borderRadius: 7, backgroundColor: "#FFF", alignSelf: "flex-start" }, hoursSwitchKnobOn: { alignSelf: "flex-end" },
  inlinePicker: { alignSelf: "flex-start", width: 155, borderWidth: 1, borderColor: "#EEE", borderRadius: 8, padding: 8 }, pickerColumns: { flexDirection: "row", height: 100 }, pickerColumn: { flex: 1 }, pickerCell: { height: 30, alignItems: "center", justifyContent: "center" }, pickerSelected: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#EEE", backgroundColor: "#FAFAFA" }, pickerDone: { alignItems: "center", paddingTop: 5 },
  shade: { flex: 1, backgroundColor: "rgba(0,0,0,.32)", alignItems: "center", justifyContent: "center", padding: 24 }, dialog: { width: "100%", maxWidth: 350, maxHeight: "70%", padding: 22, borderRadius: 16, backgroundColor: "white" }, dialogHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }, option: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 15, borderBottomWidth: 1, borderColor: "#F0F0F0" }, timeDialog: { backgroundColor: "white", padding: 20, borderRadius: 12, width: "100%", maxWidth: 300 }, timeOptions: { maxHeight: 285, marginBottom: 12 }, timeOption: { padding: 14, borderBottomWidth: 1, borderColor: "#F3F3F3", alignItems: "center" }, message: { fontSize: FONT.body, color: "#333", lineHeight: 22, marginBottom: 24 },
})
