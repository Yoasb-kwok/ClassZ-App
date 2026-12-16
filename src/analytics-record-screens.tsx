import { useState } from "react"
import Feather from "@expo/vector-icons/Feather"
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ImageStyle, type StyleProp } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useAccountData, type PassportLesson, type PassportMedia, type PassportRecord } from "./account-data"
import { assetUrl } from "./api"
import { FONT } from "./typography"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function parsedDate(raw?: string | null) {
  if (!raw) return null
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function formatRecordDate(raw?: string | null) {
  const parsed = parsedDate(raw)
  if (!parsed) return raw || ""
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
}

function formatGroupDate(raw?: string | null) {
  const parsed = parsedDate(raw)
  if (!parsed) return ""
  return `${parsed.getDate()} ${MONTHS[parsed.getMonth()]}, ${String(parsed.getFullYear()).slice(-2)}`
}

function formatWeekdayDate(raw?: string | null) {
  const parsed = parsedDate(raw)
  if (!parsed) return ""
  return `${parsed.getDate()} ${MONTHS[parsed.getMonth()]} (${WEEKDAYS[parsed.getDay()]})`
}

function lessonImage(lesson: PassportLesson) {
  const direct = lesson.photo_url || lesson.image
  if (direct) return assetUrl(direct)
  const recordPhoto = lesson.records?.map((record) => record.photo_url).find((photo) => photo)
  return recordPhoto ? assetUrl(recordPhoto) : null
}

function groupLessons(lessons: PassportLesson[]) {
  const groups = new Map<string, { label: string; at: number; lessons: PassportLesson[] }>()
  const undated: PassportLesson[] = []
  lessons.forEach((lesson) => {
    const label = formatGroupDate(lesson.latest_at)
    const at = parsedDate(lesson.latest_at)?.getTime()
    if (!label || at == null) {
      undated.push(lesson)
      return
    }
    const group = groups.get(label) || { label, at, lessons: [] }
    group.lessons.push(lesson)
    groups.set(label, group)
  })
  const dated = [...groups.values()].sort((a, b) => b.at - a.at)
  return undated.length ? [...dated, { label: "", at: 0, lessons: undated }] : dated
}

function lessonsFor(kind: "academic" | "activity", lessons: PassportLesson[]) {
  return lessons.filter((lesson) => !lesson.kind || lesson.kind === kind)
}

function RecordHeader({ navigation, title }: { navigation: any; title: string }) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" style={styles.backButton} onPress={() => navigation.goBack()}>
        <Feather name="arrow-left" size={18} color="#858585" />
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerSpacer} />
    </View>
  )
}

function Meta({ icon, children }: { icon: keyof typeof Feather.glyphMap; children: React.ReactNode }) {
  return (
    <View style={styles.metaRow}>
      <Feather name={icon} size={13} color="#6C7477" />
      <Text style={styles.metaText}>{children}</Text>
    </View>
  )
}

function PhotoSlot({ uri, style }: { uri?: string | null; style: StyleProp<ImageStyle> }) {
  if (uri) return <Image source={{ uri }} style={style} resizeMode="cover" />
  return <View style={style} />
}

function RowMeta({ icon, children, color = "#222222" }: { icon: keyof typeof Feather.glyphMap; children: React.ReactNode; color?: string }) {
  return (
    <View style={styles.metaRow}>
      <Feather name={icon} size={16} color={color} />
      <Text style={[styles.rowMetaText, { color }]} numberOfLines={1}>{children}</Text>
    </View>
  )
}

function RecordList({ navigation, title, lessons }: { navigation: any; title: string; lessons: PassportLesson[] }) {
  const groups = groupLessons(lessons)
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <RecordHeader navigation={navigation} title={title} />
      <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {lessons.length === 0 ? (
          <Text style={styles.noteBody}>No records yet.</Text>
        ) : groups.map((group) => (
          <View key={group.label || "undated"} style={styles.dateGroup}>
            {group.label ? <Text style={styles.dateHeading}>{group.label}</Text> : null}
            {group.lessons.map((record) => {
              const count = record.record_count ?? record.records?.length
              const centre = record.center_name || record.location
              return (
                <Pressable
                  key={record.id}
                  accessibilityRole="button"
                  accessibilityLabel={record.title}
                  style={styles.recordListCard}
                  onPress={() => navigation.navigate("ProgramRecordApp", { programTitle: record.title, programId: record.id })}
                >
                  <PhotoSlot uri={lessonImage(record)} style={styles.recordListImage} />
                  <View style={styles.recordListCopy}>
                    <Text style={styles.recordListTitle} numberOfLines={2}>{record.title}</Text>
                    {count ? <RowMeta icon="folder">{`${count} Record${count === 1 ? "" : "s"}`}</RowMeta> : null}
                    {centre ? <RowMeta icon="map-pin">{centre}</RowMeta> : null}
                  </View>
                </Pressable>
              )
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

export function AcademicRecordScreen({ navigation }: { navigation: any }) {
  const { learning } = useAccountData()
  return <RecordList navigation={navigation} title="Academic Record" lessons={lessonsFor("academic", learning?.lessons || [])} />
}

export function ActivityRecordScreen({ navigation }: { navigation: any }) {
  const { learning } = useAccountData()
  return <RecordList navigation={navigation} title="Activity Record" lessons={lessonsFor("activity", learning?.lessons || [])} />
}

export function ProgramRecordScreen({ navigation, route }: { navigation: any; route: { params: { programTitle: string;programId?:string } } }) {
  const { learning } = useAccountData()
  const title = route.params.programTitle
  const lesson = (learning?.lessons || []).find((item) => route.params.programId ? item.id===route.params.programId : item.title === title)
  const records = lesson?.records || []
  const centre = lesson?.center_name || lesson?.location
  const count = lesson?.record_count ?? (records.length || undefined)
  const host = lesson?.center_name || lesson?.instructor
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <RecordHeader navigation={navigation} title="Program Record" />
      <ScrollView contentContainerStyle={styles.programContent} showsVerticalScrollIndicator={false}>
        {!lesson ? <Text style={styles.noteBody}>No records yet.</Text> : (
          <>
            <PhotoSlot uri={lessonImage(lesson)} style={styles.programBanner} />
            <View style={styles.programIntro}>
              <Text style={styles.programTitle}>{title}</Text>
              <View style={styles.programMeta}>
                {count ? (
                  <View style={styles.recordListMetaLine}>
                    <RowMeta icon="folder" color="#5E5E5E">{`${count} Record${count === 1 ? "" : "s"}`}</RowMeta>
                  </View>
                ) : null}
                {centre ? <RowMeta icon="map-pin" color="#5E5E5E">{centre}</RowMeta> : null}
              </View>
            </View>
            {host ? (
              <View style={styles.hostBlock}>
                <Text style={styles.hostHeading}>Hosted by</Text>
                <View style={styles.hostRow}>
                  <View style={styles.hostAvatar} />
                  <Text style={styles.hostName}>{host}</Text>
                </View>
              </View>
            ) : null}
            {records.length === 0 ? <Text style={styles.noteBody}>No published coach notes yet.</Text> : (
              <View style={styles.recentBlock}>
                <Text style={styles.hostHeading}>Recent Records</Text>
                {records.map((record) => {
                  const when = formatWeekdayDate(record.created_at)
                  return (
                    <Pressable
                      key={record.id}
                      accessibilityRole="button"
                      accessibilityLabel={record.class_focus || title}
                      style={styles.recentCard}
                      onPress={() => navigation.navigate("ClassRecordApp", { programTitle: title, lesson: String(record.id) })}
                    >
                      {record.class_focus ? <Text style={styles.recentTitle}>{record.class_focus}</Text> : null}
                      {when ? <RowMeta icon="clipboard" color="#5E5E5E">{when}</RowMeta> : null}
                      {centre ? <RowMeta icon="map-pin" color="#5E5E5E">{centre}</RowMeta> : null}
                      {lesson?.instructor ? (
                        <View style={styles.recentCoach}>
                          <View style={styles.recentCoachAvatar} />
                          <Text style={styles.recentCoachName}>{`By ${lesson.instructor}`}</Text>
                        </View>
                      ) : null}
                    </Pressable>
                  )
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

export function ClassRecordScreen({ navigation, route }: { navigation: any; route: { params: { programTitle: string; lesson: string } } }) {
  const {learning}=useAccountData()
  const record=(learning?.lessons||[]).flatMap(l=>l.records||[]).find(r=>String(r.id)===route.params.lesson)
  const fields: [string, string | undefined][] = record ? [
    ["Today’s Focus", record.class_focus],
    ["What We Observed", record.observed?.join("\n")],
    ["Strongest areas", record.strongest_areas?.join("\n")],
    ["Needs more attention", record.attention_areas?.join("\n")],
    ["What to work on", record.student_work_on],
    ["Progress", record.progress_level],
    ["Coach comment", record.additional_comment],
  ] : []
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <RecordHeader navigation={navigation} title="Class Record" />
      <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.heroTitle}>{route.params.programTitle}</Text>
        <Meta icon="calendar">{formatRecordDate(record?.created_at)}</Meta>
        {fields.filter(([, value]) => value).map(([label, value]) => (
          <View key={label} style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{label}</Text>
            <Text style={styles.noteBody}>{value}</Text>
          </View>
        ))}
        {record?.photo_url&&<Image accessibilityLabel="Learning record photo" source={{uri:assetUrl(record.photo_url)!}} style={{width:"100%",height:240,borderRadius:12}} resizeMode="contain"/>}
        {!record&&<Text style={styles.noteBody}>This record is no longer available. Refresh your learning records.</Text>}
      </ScrollView>
    </SafeAreaView>
  )
}

function MediaList({ navigation, title, items, banner = false }: { navigation: any; title: string; items: PassportMedia[]; banner?: boolean }) {
  const [selected, setSelected] = useState<number | null>(null)
  const current = selected !== null ? items[selected] : null
  const imageOf = (item: PassportMedia) => assetUrl(item.image)
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <RecordHeader navigation={navigation} title={title} />
      <ScrollView contentContainerStyle={banner ? styles.bannerContent : styles.samplesContent} showsVerticalScrollIndicator={false}>
        {items.length === 0 ? <Text style={styles.noteBody}>Nothing has been published yet.</Text> : items.map((item, index) => {
          const image = imageOf(item)
          return (
            <Pressable key={String(item.id)} accessibilityRole="button" accessibilityLabel={`View ${item.title}`} style={banner ? styles.bannerItem : styles.sampleItem} onPress={() => image && setSelected(index)}>
              <PhotoSlot uri={image} style={banner ? styles.bannerImage : styles.sampleImage} />
              <Text style={banner ? styles.bannerTitle : styles.sampleTitle}>{item.title}</Text>
              <View style={banner ? styles.bannerMeta : styles.sampleMeta}>
                {item.date ? <Text style={banner ? styles.bannerDate : styles.sampleDate}>{formatRecordDate(item.date)}</Text> : banner ? <View style={styles.bannerDateSpacer} /> : null}
                {item.centre ? (
                  <View style={styles.bannerCentre}>
                    {banner ? <View style={styles.bannerCentreMark} /> : null}
                    <Text style={banner ? styles.bannerCentreName : styles.sampleCentreName} numberOfLines={1}>{item.centre}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          )
        })}
      </ScrollView>
      <Modal visible={current != null && Boolean(imageOf(current))} animationType="fade" transparent onRequestClose={() => setSelected(null)}>
        <View style={styles.previewOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" style={styles.previewClose} onPress={() => setSelected(null)}><Feather name="x" size={22} color="#222222" /></Pressable>
          {current && imageOf(current) ? <Image source={{ uri: imageOf(current) || "" }} style={styles.fullSample} resizeMode="contain" /> : null}
        </View>
      </Modal>
    </SafeAreaView>
  )
}

export function MomentsScreen({ navigation }: { navigation: any }) {
  const { learning } = useAccountData()
  return <MediaList navigation={navigation} title="Moments" items={learning?.moments || []} />
}

export function WorkSamplesScreen({ navigation }: { navigation: any }) {
  const { learning } = useAccountData()
  return <MediaList navigation={navigation} title="Work Samples" items={learning?.workSamples || []} banner />
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  header: { width: "100%", maxWidth: 520, alignSelf: "center", height: 62, paddingHorizontal: 16, flexDirection: "row", alignItems: "center" },
  backButton: { width: 35, height: 35, borderRadius: 18, backgroundColor: "#EBEBEB", alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: "400", color: "#000000", textAlign: "center" },
  headerSpacer: { width: 35 },
  listContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 32, gap: 20 },
  dateGroup: { gap: 16, width: "100%" },
  dateHeading: { fontSize: 22, fontWeight: "600", color: "#000000" },
  recordListCard: { padding: 16, borderRadius: 12, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", gap: 10, shadowColor: "#000000", shadowOpacity: 0.12, shadowOffset: { width: 0, height: 6 }, shadowRadius: 8, elevation: 4 },
  recordListImage: { width: 93, height: 89, borderRadius: 12, backgroundColor: "#F3F4F6" },
  recordListCopy: { flex: 1, gap: 10, minWidth: 0 },
  recordListTitle: { fontSize: 14, fontWeight: "500", color: "#222222" },
  rowMetaText: { flex: 1, fontSize: 10, color: "#222222" },
  programContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 40, gap: 20 },
  programBanner: { width: "100%", height: 212, borderRadius: 12, backgroundColor: "#F3F4F6" },
  programIntro: { gap: 16, width: "100%" },
  programTitle: { fontSize: 22, fontWeight: "600", color: "#000000", textAlign: "center" },
  recordListMetaLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
  patternBadge: { paddingHorizontal: 5, paddingVertical: 3, borderRadius: 2, fontSize: FONT.micro, color: "#555555", overflow: "hidden" },
  warmBadge: { backgroundColor: "#FFF7DF" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, minWidth: 0 },
  metaText: { fontSize: FONT.caption, color: "#5E5E5E", flexShrink: 1 },
  detailContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  heroImage: { width: "100%", maxWidth: 343, aspectRatio: 343 / 213, alignSelf: "center", borderRadius: 9 },
  heroTitle: { fontSize: FONT.heading, fontWeight: "700", color: "#222222", textAlign: "center", marginTop: 4 },
  programMeta: { gap: 10, width: "100%" },
  hostBlock: { gap: 16, width: "100%" },
  hostHeading: { fontSize: 16, fontWeight: "600", color: "#000000" },
  hostRow: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 20, paddingHorizontal: 16 },
  hostAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: "#F3F4F6" },
  hostAvatarSmall: { width: 42, height: 42, borderRadius: 21 },
  hostCopy: { flex: 1, minWidth: 0 },
  hostName: { flex: 1, fontSize: 14, fontWeight: "600", color: "#222222" },
  hostRole: { marginTop: 3, fontSize: FONT.caption, color: "#777777" },
  hostRating: { flexDirection: "row", alignItems: "center", gap: 4 },
  hostRatingText: { fontSize: FONT.caption, color: "#222222" },
  chartWrap: { minHeight: 220, paddingTop: 15, position: "relative", justifyContent: "center" },
  chartAxis: { position: "absolute", left: 0, top: 85, fontSize: FONT.micro, color: "#667078", transform: [{ rotate: "-90deg" }] },
  chartBottomAxis: { alignSelf: "center", marginTop: -9, fontSize: FONT.micro, color: "#667078" },
  sectionCard: { padding: 16, borderRadius: 8, backgroundColor: "#FFFFFF", shadowColor: "#000000", shadowOpacity: 0.1, shadowOffset: { width: 0, height: 3 }, shadowRadius: 9, elevation: 3 },
  noteCardHeading: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  noteArt: { width: 42, height: 42 },
  noteBody: { fontSize: 10, lineHeight: 16, color: "#222222" },
  sectionTitle: { fontSize: 16, fontWeight: "500", color: "#222222" },
  noteBlock: { paddingVertical: 15, gap: 7 },
  noteDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E2E2E2" },
  noteTitle: { fontSize: FONT.body, fontWeight: "600", color: "#222222" },
  sectionHeading: { marginTop: 8, fontSize: FONT.headline, fontWeight: "700", color: "#222222" },
  recentBlock: { gap: 16, width: "100%" },
  recentCard: { padding: 16, borderRadius: 12, backgroundColor: "#FFFFFF", shadowColor: "#000000", shadowOpacity: 0.12, shadowOffset: { width: 0, height: 6 }, shadowRadius: 8, elevation: 4, gap: 10 },
  recentTitle: { fontSize: 14, fontWeight: "400", color: "#222222" },
  recentMeta: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6 },
  recentCoach: { alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 4 },
  recentCoachAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#F3F4F6" },
  recentCoachName: { fontSize: 10, fontWeight: "600", color: "#222222" },
  classMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  focusCard: { marginTop: 12 },
  focusTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  focusBody: { marginTop: 7, fontSize: FONT.caption, color: "#555555" },
  samplePreview: { width: "100%", height: 210, borderRadius: 8 },
  samplesContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 28, gap: 14 },
  sampleItem: { gap: 6 },
  sampleImage: { width: "100%", height: 210, borderRadius: 8, backgroundColor: "#F3F4F6" },
  bannerContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 32, gap: 20 },
  sampleTitle: { fontSize: FONT.headline, fontWeight: "600", color: "#222222" },
  sampleMeta: { flexDirection: "row", alignItems: "center", gap: 5 },
  sampleDate: { fontSize: FONT.caption, color: "#6A6A6A" },
  sampleCentreLogo: { width: 18, height: 18, borderRadius: 9, marginLeft: 8 },
  sampleCentreName: { flex: 1, fontSize: FONT.micro, color: "#222222" },
  bannerItem: { gap: 10, width: "100%" },
  bannerImage: { width: "100%", height: 212, borderRadius: 12, backgroundColor: "#F3F4F6" },
  bannerTitle: { fontSize: 16, fontWeight: "500", color: "#222222" },
  bannerMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  bannerDate: { flex: 1, fontSize: 14, fontWeight: "400", color: "#5E5E5E" },
  bannerDateSpacer: { flex: 1 },
  bannerCentre: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  bannerCentreMark: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#F3F4F6" },
  bannerCentreName: { flexShrink: 1, fontSize: 10, fontWeight: "600", color: "#222222" },
  previewOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", justifyContent: "center", padding: 12 },
  previewClose: { position: "absolute", top: 45, right: 20, zIndex: 1, width: 40, height: 40, borderRadius: 20, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  fullSample: { width: "100%", height: "80%" },
})
