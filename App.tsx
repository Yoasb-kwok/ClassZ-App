import { useEffect, useMemo, useRef, useState } from "react"
import QRCode from "react-native-qrcode-svg"
import { StatusBar } from "expo-status-bar"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { jwtDecode } from "jwt-decode"
import { NavigationContainer } from "@react-navigation/native"
import { createNativeStackNavigator } from "@react-navigation/native-stack"
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs"
import Feather from "@expo/vector-icons/Feather"
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons"
import { SvgXml } from "react-native-svg"
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context"
import { GestureHandlerRootView, Swipeable } from "react-native-gesture-handler"
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  type StyleProp,
  type TextStyle,
  View,
} from "react-native"
import {
  FIGMA_FLOW_BY_GROUP,
  FIGMA_FLOW_GROUP_LABELS,
  FIGMA_FLOW_GROUPS,
  FIGMA_FLOW_ITEMS,
  findFlowItem,
  type FigmaFlowGroup,
  type FigmaFlowItem,
} from "./src/figma-flow"
import { FIGMA_ASSETS } from "./src/figma-asset-urls"
import { PAYMENT_ICONS } from "./src/payment-svgs"
import { createInitialFlowAppState, EMPTY_STUDENT, FlowApplicationSurface, selectedStudentOf, type FlowAppState } from "./src/flow-application"
import { apiRequest, assetUrl, errorMessage, isMissingRoute } from "./src/api"
import { pickProfileImage } from "./src/pick-profile-image"
import { AccountDataProvider, useAccountData } from "./src/account-data"
import { HOME_BANNER, HOME_PASSPORT_IMAGE, HOME_RECOMMEND_IMAGES, HOME_TRENDING_IMAGES, NAV_ICONS, SEARCH_BANNER_CENTRE, SEARCH_BANNER_PARENT, SEARCH_CATEGORY_COLORS, SEARCH_CATEGORY_IMAGES } from "./src/home-assets"
import { HOME_CATEGORY_SVGS } from "./src/home-category-svgs"
import { HOME_HEADER_SVGS } from "./src/home-header-svgs"
import { ANALYTICS_SVGS } from "./src/analytics-svgs"
import { AcademicRecordScreen, ActivityRecordScreen, ClassRecordScreen, MomentsScreen, ProgramRecordScreen, WorkSamplesScreen } from "./src/analytics-record-screens"
import { LearningCompanionScreen } from "./src/learning-companion"
import {
  AuthLandingScreen,
  ForgotPasswordScreen,
  LoginFormScreen,
  RegisterAccountTypeScreen,
  RegisterFormScreen,
  type AuthRole,
} from "./src/auth-screens"
import { LOGIN_SVGS } from "./src/login-svgs"
import { CoachFlow } from "./src/coach-screens"
import { CentreOwnerFlow } from "./src/centre-owner-screens"
import { FONT } from "./src/typography"
import { LOCALE_LABELS, nextLocale, tInbox, tMain, tNotification, tSearch, type AppLocale } from "./src/i18n"
import { schedulesForProgram, type ClassScheduleOption, type LessonDate } from "./src/class-schedules"
import { getNotificationsLatestFirst, noticeToNotification, type ClassNotification } from "./src/notifications"
import { findInboxThread, getInboxMessages, INBOX_THREADS, type InboxChatMessage, type InboxThread } from "./src/inbox"

type ClasszPortalRole = "platform_admin" | "center_admin" | "coach" | "parent" | "student"

type Session = {
  token: string
  portal?: AuthRole
  user: {
    email: string
    name: string
    role: ClasszPortalRole
    center_id?: number | null
  }
}

type ScheduleClassDetailRouteParams = {
  enrollmentId?: string
  title: string
  time: string
  date: string
  lesson: string
  image: string
  color: string
  child: string
  location?: string
  coach?: string
  afterAttendance?: boolean
}

type RootStackParamList = {
  AuthLanding: undefined
  Login: { role: AuthRole }
  RegisterAccountType: { role?: AuthRole } | undefined
  RegisterForm: { accountType: "parent" | "coach" | "centre" }
  ForgotPassword: { role: AuthRole }
  CoachSetup: { email?: string } | undefined
  CoachApp: undefined
  CentreOwnerApp: undefined
  AppTabs: undefined
  CentreDetailApp: undefined
  ReviewApp: undefined
  MemberProfileApp: MemberProfileRoute
  ProgramListApp: undefined
  ClassOptionApp: undefined
  ReservationApp: { schedule?: ClassScheduleOption } | undefined
  ReservationConfirmedApp: { schedule: ClassScheduleOption; total: number }
  SelectChildApp: undefined
  PromoteCodeApp: undefined
  PersonalSettingApp: undefined
  ChangePasswordApp: undefined
  LanguageApp: undefined
  EnrollmentTermsApp: undefined
  ContactUsApp: undefined
  ContactThanksApp: undefined
  ChildProfileApp: undefined
  ChildDetailsApp: { childId: string }
  AddChildProfileApp: undefined
  FavouriteApp: undefined
  TransactionsApp: undefined
  TransactionDetailApp: { transactionId: string }
  CompletedClassDetailApp: { transactionId: string; enrollmentId?: string }
  ScheduleClassDetailApp: ScheduleClassDetailRouteParams
  VerificationCodeApp: ScheduleClassDetailRouteParams
  AttendanceConfirmedApp: ScheduleClassDetailRouteParams
  AcademicDashboardApp: undefined
  ActivityDashboardApp: undefined
  ActivityLearningPictureApp: {kind?:"academic"|"activity"}|undefined
  AcademicRecordApp: undefined
  ActivityRecordApp: undefined
  ProgramRecordApp: { programTitle: string; programId?:string }
  ClassRecordApp: { programTitle: string; lesson: string }
  WorkSamplesApp: undefined
  MomentsApp: undefined
  LearningRecordsApp: undefined
  CompanionApp: undefined
  InboxApp: undefined
  InboxMessageApp: { threadId: string }
  NotificationApp: undefined
  FigmaFlowLibrary: undefined
  FigmaFlowDetail: { itemId: string }
  FlowRunner: { group: FigmaFlowGroup; itemId?: string }
  AllFlowsOverview: undefined
}

type TabsParamList = {
  Home: undefined
  Search: undefined
  Schedule: undefined
  Analytics: undefined
  Profile: undefined
}

const SESSION_KEY = "classz_mobile_session"
const LOCALE_KEY = "classz_mobile_locale"

function isoFromBirthday(input: string): string | null {
  const t = input.trim()
  if (!t) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t
  const dmy = t.match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/)
  if (!dmy) return null
  return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`
}
const PROFILE_FEATURE_ICONS = {
  childProfile: require("./assets/figma/profile/child-profile.png"),
  favourite: require("./assets/figma/profile/favourite.png"),
}
const Stack = createNativeStackNavigator<RootStackParamList>()
const Tab = createBottomTabNavigator<TabsParamList>()

type SearchFilterState = {
  districts: string[]
  minPrice: string
  maxPrice: string
  ratings: number[]
  services: string[]
}

type MemberProfileRoute = { memberId: string }

const SEARCH_FILTER_DISTRICTS = [
  {
    region: "Hong Kong Island",
    rows: [
      ["Central", "Admiralty", "Sheung Wan"],
      ["Sai Ying Pun", "Kennedy Town", "Repulse Bay"],
      ["Causeway Bay", "North Point", "Mid-Levels"],
      ["Wong Chuk Hang", "Quarry Bay", "Tai Koo"],
      ["Chai Wan", "Aberdeen", "Stanley", "Tin Hau"],
    ],
  },
  {
    region: "Kowloon",
    rows: [
      ["Tsim Sha Tsui", "Yau Ma Tei", "Mong Kok"],
      ["Jordan", "Prince Edward", "Sham Shui Po"],
      ["Cheung Sha Wan", "Lai Chi Kok", "Mei Foo"],
      ["Kowloon Tong", "Olympic", "Ho Man Tin"],
      ["Hung Hom", "To Kwa Wan", "Wong Tai Sin"],
      ["Kai Tak", "Diamond Hill", "San Po Kong"],
      ["Kwun Tong", "Ngau Tau Kok", "Kowloon Bay"],
      ["Lam Tin", "Yau Tong"],
    ],
  },
  {
    region: "New Territories",
    rows: [
      ["Tsuen Wan", "Kwai Fong", "Kwai Chung"],
      ["Tsing Yi", "Tuen Mun", "Yuen Long"],
      ["Tin Shui Wai", "Sheung Shui", "Fanling"],
      ["Tai Po", "Sha Tin", "Fo Tan", "Ma On Shan"],
      ["Tai Wai", "Sai Kung", "Tseung Kwan O"],
      ["Hang Hau", "Po Lam", "LOHAS Park"],
      ["Tung Chung", "Mui Wo", "Discovery Bay"],
      ["Islands"],
    ],
  },
] as const

const SEARCH_FILTER_SERVICES = [
  ["SEN-inclusive", "Performance Opportunity"],
  ["Exam / Certificate Pathway", "Small Class Size"],
] as const

const CALENDAR_KIT_COLORS = ["#0ABAB5", "#FFC943", "#FC5555"] as const

const DEFAULT_SEARCH_FILTERS: SearchFilterState = {
  districts: [
    "Central", "Kennedy Town", "Mid-Levels", "Wong Chuk Hang", "Aberdeen", "Tsim Sha Tsui",
    "Prince Edward", "Mei Foo", "Kowloon Tong", "To Kwa Wan", "Diamond Hill", "Ngau Tau Kok",
    "Tsuen Wan", "Tuen Mun", "Fanling", "Tai Po", "Sai Kung", "Po Lam", "Mui Wo",
  ],
  minPrice: "100",
  maxPrice: "900",
  ratings: [4, 5],
  services: ["SEN-inclusive", "Exam / Certificate Pathway"],
}

const APP_TAB_BAR_STYLE = {
  borderTopWidth: 1,
  borderTopColor: "#E0E0E0",
  height: 82,
  paddingTop: 12,
  paddingBottom: 22,
  paddingHorizontal: 24,
  backgroundColor: "#FFFFFF",
  shadowColor: "#809BCE",
  shadowOpacity: 0.2,
  shadowOffset: { width: 0, height: -2 },
  shadowRadius: 32,
  elevation: 12,
} as const

function mapJwtRole(payload: { role?: string; is_admin?: number }): ClasszPortalRole {
  if (Number(payload.is_admin) === 1) return "platform_admin"
  const role = String(payload.role || "").toLowerCase()
  if (role === "center_admin") return "center_admin"
  if (role === "coach") return "coach"
  if (role === "parent") return "parent"
  if (role === "student") return "student"
  return "center_admin"
}

async function apiLogin(loginIdentifier: string, password: string): Promise<Session> {
  const data = await apiRequest<{
    token?: string
    user?: { email?: string; name?: string; username?: string }
  }>("/user/login", {
    method: "POST",
    body: { loginIdentifier: loginIdentifier.trim(), password, rememberMe: true },
  })
  if (!data.token) {
    throw new Error("Login failed")
  }
  const payload = jwtDecode<{ role?: string; is_admin?: number; center_id?: number; email?: string; name?: string }>(data.token)
  return {
    token: data.token,
    user: {
      email: data.user?.email || payload.email || loginIdentifier.trim(),
      name: data.user?.name || data.user?.username || payload.name || loginIdentifier.trim(),
      role: mapJwtRole(payload),
      center_id: payload.center_id ?? null,
    },
  }
}

function firstNameOf(name: string) {
  const trimmed = name.trim()
  return trimmed.split(/\s+/)[0] || trimmed
}

function HomeScreen({
  navigation,
  session,
  flowAppState,
  setFlowAppState,
  locale,
}: {
  navigation: any
  session: Session
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
  locale: AppLocale
  onToggleLocale: () => void
}) {
  const t = tMain(locale)
  const { account, favourites, favouritesAvailable, toggleFavourite } = useAccountData()
  const helloName = firstNameOf(account?.name || account?.full_name || session.user.name)
  const categories = ["Music", "Art", "STEM", "Academic"] as const
  const categoryLabel = (category: (typeof categories)[number]) => {
    if (category === "Music") return t.music
    if (category === "Art") return t.art
    if (category === "STEM") return t.stem
    return t.academic
  }
  const recommended = flowAppState.programs
  const trending = flowAppState.programs.filter((program) => /workshop|short_term|summer/i.test(program.courseType || ""))

  const filteredRecommended = flowAppState.selectedCategory
    ? recommended.filter((p) => p.category.toLowerCase() === flowAppState.selectedCategory?.toLowerCase())
    : recommended

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, styles.familyPageContent]}>
        <View style={styles.topHeaderRow}>
          <View style={styles.profileHeader}>
            <Image source={{ uri: accountAvatarUrl(account) }} style={styles.profileAvatarSmall} />
            <View>
              <Text style={styles.helloText}>{t.hello(helloName)}</Text>
            </View>
          </View>
          <View style={styles.topHeaderActions}>
            <Pressable accessibilityLabel="Notifications" style={styles.iconBubble} onPress={() => navigation.navigate("NotificationApp")}>
              <SvgXml xml={HOME_HEADER_SVGS.notification} width={16} height={16} />
            </Pressable>
            <Pressable accessibilityLabel="Inbox" style={styles.iconBubble} onPress={() => navigation.navigate("InboxApp")}>
              <SvgXml xml={HOME_HEADER_SVGS.inbox} width={16} height={16} />
            </Pressable>
          </View>
        </View>
        <Text style={styles.familySectionTitle}>{t.recommendYou}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalCardsScroll}
          contentContainerStyle={styles.horizontalCardsContent}
        >
          {filteredRecommended.map((p, idx) => (
            <View key={p.id} style={styles.homeWideCardOuter}>
              <View style={styles.homeWideCardShadow}>
                <Pressable
                  style={styles.homeWideCard}
                  onPress={() => {
                    setFlowAppState((prev) => ({
                      ...prev,
                      selectedProgramId: p.id,
                      selectedCentreId: p.centreId || prev.selectedCentreId,
                    }))
                    navigation.navigate("ClassOptionApp")
                  }}
                >
                  <View style={styles.homeWideCardImageWrap}>
                    <Image
                      source={p.imageUrl ? { uri: p.imageUrl } : HOME_RECOMMEND_IMAGES[idx % HOME_RECOMMEND_IMAGES.length]}
                      style={styles.homeWideCardImage}
                      resizeMode="cover"
                    />
                    {flowAppState.centres.find((centre) => centre.id === p.centreId)?.supportsSen ? (
                      <View style={styles.senBadgeOnImage}>
                        <Feather name="check-circle" size={12} color="#222" />
                        <Text style={styles.senBadgeText}>SEN</Text>
                      </View>
                    ) : null}
                    <Pressable
                      accessibilityLabel="Favourite program"
                      hitSlop={8}
                      style={styles.heartOnImage}
                      onPress={(event) => {
                        event.stopPropagation()
                        const courseId = Number(p.id)
                        if (!favouritesAvailable || !Number.isInteger(courseId)) {
                          Alert.alert("Favourites", "Saving favourites isn't available yet.")
                          return
                        }
                        toggleFavourite("course", courseId).catch((err) => Alert.alert("Favourites", errorMessage(err)))
                      }}
                    >
                      <Feather
                        name="heart"
                        size={16}
                        color={favourites.some((item) => item.item_type === "course" && String(item.item_id) === p.id) ? "#E22255" : "#fff"}
                      />
                    </Pressable>
                  </View>
                  <View style={styles.homeWideCardBody}>
                    <View style={styles.homeWideCardTopMeta}>
                      <Text style={styles.homeWideCardTitle} numberOfLines={1}>{p.title}</Text>
                      <View style={styles.ratingRow}>
                        <Feather name="star" size={12} color="#111827" />
                        <Text style={styles.homeWideCardRating}>{p.rating.toFixed(2)}</Text>
                      </View>
                    </View>
                    <Text style={styles.homeWideCardMeta}>
                      ${p.price} {t.lesson} · {p.location}
                    </Text>
                  </View>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>

        <Image source={HOME_BANNER} style={styles.homeBannerImage} resizeMode="cover" />

        <View style={styles.categoryContainer}>
          <View style={styles.categoriesRow}>
            {categories.map((category) => (
              <Pressable
                key={category}
                style={[
                  styles.categoryIconCard,
                  flowAppState.selectedCategory?.toLowerCase() === category.toLowerCase()
                    ? styles.categoryIconCardActive
                    : null,
                ]}
                onPress={() =>
                  setFlowAppState((prev) => ({
                    ...prev,
                    selectedCategory:
                      prev.selectedCategory?.toLowerCase() === category.toLowerCase() ? null : category,
                  }))
                }
              >
                <SvgXml xml={HOME_CATEGORY_SVGS[category]} width={25} height={25} />
                <Text style={styles.categoryPillText} numberOfLines={1}>{categoryLabel(category)}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Text style={styles.familySectionTitle}>{t.trendingWorkshop}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalCardsScroll}
          contentContainerStyle={styles.horizontalCardsContent}
        >
          {trending.length === 0 ? (
            <Text style={styles.cardMeta}>No workshops are published yet.</Text>
          ) : trending.map((item, idx) => (
            <Pressable
              key={item.id}
              style={styles.homeTrendingCard}
              onPress={() => {
                setFlowAppState((prev) => ({
                  ...prev,
                  selectedProgramId: item.id,
                  selectedCentreId: item.centreId || prev.selectedCentreId,
                }))
                navigation.navigate("ClassOptionApp")
              }}
            >
              <Image
                source={item.imageUrl ? { uri: item.imageUrl } : HOME_TRENDING_IMAGES[idx % HOME_TRENDING_IMAGES.length]}
                style={styles.homeTrendingImage}
                resizeMode="cover"
              />
              <Text style={styles.homeTrendingTitle} numberOfLines={1}>{item.title}</Text>
              <Text style={styles.homeTrendingMeta} numberOfLines={1}>{item.location || item.category}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.familySectionTitle}>{t.getStarted}</Text>
        <Pressable style={styles.passportCardShadow} onPress={() => navigation.navigate("Analytics")}>
          <View style={styles.passportCard}>
            <View style={styles.passportHeroWrap}>
              <Image source={HOME_PASSPORT_IMAGE} style={styles.passportHeroImage} resizeMode="cover" />
            </View>
            <View style={styles.passportBody}>
              <Text style={styles.passportTitle}>{t.explorePassport}</Text>
              <Text style={styles.passportDesc}>{t.passportDesc}</Text>
            </View>
          </View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

function SearchTabScreen({
  navigation,
  flowAppState,
  setFlowAppState,
  locale,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
  locale: AppLocale
}) {
  const t = tSearch(locale)
  const { favourites, favouritesAvailable, toggleFavourite } = useAccountData()
  const favouriteCentreIds = favourites.filter((item) => item.item_type === "centre").map((item) => String(item.item_id))
  const [showFilters, setShowFilters] = useState(false)
  const [draftFilters, setDraftFilters] = useState<SearchFilterState>(DEFAULT_SEARCH_FILTERS)
  const [appliedFilters, setAppliedFilters] = useState<SearchFilterState | null>(null)
  const [collapsedFilterRegions, setCollapsedFilterRegions] = useState<string[]>([])
  const categories = ["STEM", "Sports", "Academic", "Art", "Music", "Others"] as const
  const categoryTabs = ["Music", "Art", "STEM", "Academic", "Sports", "Others"] as const
  const categoryIcons = {
    STEM: "vector-polyline",
    Sports: "basketball",
    Academic: "book-open-page-variant",
    Art: "palette",
    Music: "music-note-eighth",
    Others: "dots-horizontal-circle-outline",
  } as const
  const categoryLabel = (category: (typeof categories)[number]) => {
    if (category === "STEM") return t.stem
    if (category === "Sports") return t.sports
    if (category === "Academic") return t.academic
    if (category === "Art") return t.art
    if (category === "Music") return t.music
    return t.others
  }

  const selectedCategory = flowAppState.selectedCategory as (typeof categories)[number] | null
  const normalizedQuery = flowAppState.searchQuery.trim().toLowerCase()
  const filteredCentres = flowAppState.centres.filter((centre) => {
    const matchesCategory = !selectedCategory || centre.categories.includes(selectedCategory)
    const matchesQuery = !normalizedQuery
      || `${centre.name} ${centre.categories.join(" ")} ${centre.location}`.toLowerCase().includes(normalizedQuery)
    const minimumPrice = Number(appliedFilters?.minPrice || 0)
    const maximumPrice = Number(appliedFilters?.maxPrice || Number.POSITIVE_INFINITY)
    const matchesDistrict = !appliedFilters?.districts.length || appliedFilters.districts.includes(centre.location)
    const matchesPrice = !appliedFilters || (centre.priceFrom >= minimumPrice && centre.priceFrom <= maximumPrice)
    const matchesRating = !appliedFilters?.ratings.length
      || appliedFilters.ratings.includes(Math.round(centre.rating))
    return matchesCategory && matchesQuery && matchesDistrict && matchesPrice && matchesRating
  })

  useEffect(() => {
    navigation.setOptions({ tabBarStyle: showFilters ? { display: "none" } : APP_TAB_BAR_STYLE })
    return () => navigation.setOptions({ tabBarStyle: APP_TAB_BAR_STYLE })
  }, [navigation, showFilters])

  const selectCategory = (category: (typeof categories)[number]) => {
    setFlowAppState((prev) => ({ ...prev, selectedCategory: category }))
  }

  const toggleCentreFavourite = (centreId: string) => {
    const id = Number(centreId)
    if (!favouritesAvailable || !Number.isInteger(id)) {
      Alert.alert("Favourites", "Saving favourites isn't available yet.")
      return
    }
    toggleFavourite("centre", id).catch((err) => Alert.alert("Favourites", errorMessage(err)))
  }

  const toggleFilterItem = (field: "districts" | "services", value: string) => {
    setDraftFilters((current) => ({
      ...current,
      [field]: current[field].includes(value)
        ? current[field].filter((item) => item !== value)
        : [...current[field], value],
    }))
  }

  const closeFilters = () => {
    setDraftFilters(appliedFilters ?? DEFAULT_SEARCH_FILTERS)
    setShowFilters(false)
  }

  const toggleFilterRegion = (region: string) => {
    setCollapsedFilterRegions((current) =>
      current.includes(region)
        ? current.filter((item) => item !== region)
        : [...current, region],
    )
  }

  if (showFilters) {
    return (
      <SafeAreaView style={styles.searchFilterScreen} edges={["top", "bottom"]}>
        <ScrollView
          style={styles.page}
          contentContainerStyle={styles.searchFilterPageContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable accessibilityLabel="Close filter" style={styles.searchFilterCloseButton} onPress={closeFilters}>
            <Feather name="x" size={18} color="#A3A3A3" />
          </Pressable>
          <Text style={styles.searchFilterPageTitle}>Filter</Text>

          {SEARCH_FILTER_DISTRICTS.map((group) => {
            const collapsed = collapsedFilterRegions.includes(group.region)
            return (
              <View key={group.region} style={styles.searchFilterRegion}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !collapsed }}
                  style={styles.searchFilterSectionHeadingRow}
                  onPress={() => toggleFilterRegion(group.region)}
                >
                  <Text style={styles.searchFilterSectionTitle}>{group.region}</Text>
                  <Feather name={collapsed ? "chevron-down" : "chevron-up"} size={14} color="#777777" />
                </Pressable>
                {!collapsed ? (
                  <View style={styles.searchFilterChipRows}>
                    {group.rows.map((row) => (
                      <View key={row.join("|")} style={styles.searchFilterChipRow}>
                        {row.map((district) => {
                          const selected = draftFilters.districts.includes(district)
                          return (
                            <Pressable
                              key={district}
                              style={[styles.searchFilterChip, selected ? styles.searchFilterChipSelected : null]}
                              onPress={() => toggleFilterItem("districts", district)}
                            >
                              <Text style={[styles.searchFilterChipText, selected ? styles.searchFilterChipTextSelected : null]}>
                                {district}
                              </Text>
                            </Pressable>
                          )
                        })}
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            )
          })}

          <View style={styles.searchFilterDivider} />
          <View style={styles.searchFilterSection}>
            <Text style={styles.searchFilterSectionTitle}>Price</Text>
            <View style={styles.searchFilterPriceRow}>
              <View style={styles.searchFilterPriceField}>
                <Text style={styles.searchFilterPriceLabel}>Minimum price</Text>
                <View style={styles.searchFilterPriceInputRow}>
                  <Text style={styles.searchFilterCurrency}>HKD</Text>
                  <TextInput
                    value={draftFilters.minPrice}
                    onChangeText={(minPrice) => setDraftFilters((current) => ({ ...current, minPrice }))}
                    keyboardType="number-pad"
                    style={styles.searchFilterPriceInput}
                  />
                </View>
              </View>
              <View style={styles.searchFilterPriceField}>
                <Text style={styles.searchFilterPriceLabel}>Maximum price</Text>
                <View style={styles.searchFilterPriceInputRow}>
                  <Text style={styles.searchFilterCurrency}>HKD</Text>
                  <TextInput
                    value={draftFilters.maxPrice}
                    onChangeText={(maxPrice) => setDraftFilters((current) => ({ ...current, maxPrice }))}
                    keyboardType="number-pad"
                    style={styles.searchFilterPriceInput}
                  />
                </View>
              </View>
            </View>
          </View>

          <View style={styles.searchFilterDivider} />
          <View style={styles.searchFilterSection}>
            <Text style={styles.searchFilterSectionTitle}>Rating</Text>
            <View style={styles.searchFilterChips}>
              {[1, 2, 3, 4, 5].map((rating) => {
                const selected = draftFilters.ratings.includes(rating)
                return (
                  <Pressable
                    key={rating}
                    style={[styles.searchFilterChip, styles.searchFilterRatingChip, selected ? styles.searchFilterChipSelected : null]}
                    onPress={() => setDraftFilters((current) => ({
                      ...current,
                      ratings: current.ratings.includes(rating)
                        ? current.ratings.filter((item) => item !== rating)
                        : [...current.ratings, rating],
                    }))}
                  >
                    <MaterialCommunityIcons
                      name={selected ? "star" : "star-outline"}
                      size={12}
                      color={selected ? "#222222" : "#8A8A8A"}
                    />
                    <Text style={[styles.searchFilterChipText, selected ? styles.searchFilterChipTextSelected : null]}>
                      {rating}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          <View style={styles.searchFilterDivider} />
          <View style={styles.searchFilterSection}>
            <Text style={styles.searchFilterSectionTitle}>Service</Text>
            <View style={styles.searchFilterChipRows}>
              {SEARCH_FILTER_SERVICES.map((row) => (
                <View key={row.join("|")} style={styles.searchFilterChipRow}>
                  {row.map((service) => {
                    const selected = draftFilters.services.includes(service)
                    return (
                      <Pressable
                        key={service}
                        style={[styles.searchFilterChip, selected ? styles.searchFilterChipSelected : null]}
                        onPress={() => toggleFilterItem("services", service)}
                      >
                        <Text style={[styles.searchFilterChipText, selected ? styles.searchFilterChipTextSelected : null]}>
                          {service}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              ))}
            </View>
          </View>

          <Pressable
            style={styles.searchFilterApplyButton}
            onPress={() => {
              setAppliedFilters(draftFilters)
              setShowFilters(false)
            }}
          >
            <Text style={styles.searchFilterApplyButtonText}>Apply filter</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, styles.familyPageContent]}>
        <Text style={styles.searchPageTitle}>{t.title}</Text>
        <View style={styles.searchInputWrap}>
          <Feather name="search" size={16} color="#717171" />
          <TextInput
            style={styles.searchInput}
            placeholder={t.placeholder}
            placeholderTextColor="#717171"
            value={flowAppState.searchQuery}
            onChangeText={(text) => setFlowAppState((prev) => ({ ...prev, searchQuery: text }))}
          />
        </View>

        {selectedCategory ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.searchCategoryTabsScroll}
              contentContainerStyle={styles.searchCategoryTabs}
            >
              {categoryTabs.map((category) => {
                const active = selectedCategory === category
                return (
                  <Pressable
                    key={category}
                    style={[styles.searchCategoryTab, active ? styles.searchCategoryTabActive : null]}
                    onPress={() => selectCategory(category)}
                  >
                    <MaterialCommunityIcons
                      name={categoryIcons[category]}
                      size={23}
                      color={active ? "#222222" : "#B9B9B9"}
                    />
                    <Text style={[styles.searchCategoryTabText, active ? styles.searchCategoryTabTextActive : null]}>
                      {categoryLabel(category)}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>

            <Pressable style={styles.searchFilterButton} onPress={() => setShowFilters(true)}>
              <Text style={styles.searchFilterText}>Filter</Text>
            </Pressable>

            <View style={styles.searchResultsList}>
              {filteredCentres.map((centre) => {
                const favourite = favouriteCentreIds.includes(centre.id)
                return (
                  <Pressable
                    key={centre.id}
                    style={styles.searchResultCard}
                    onPress={() => {
                      setFlowAppState((prev) => ({ ...prev, selectedCentreId: centre.id }))
                      navigation.navigate("CentreDetailApp")
                    }}
                  >
                    <View style={styles.searchResultImageWrap}>
                      <Image
                        source={centre.imageUrl ? { uri: centre.imageUrl } : HOME_RECOMMEND_IMAGES[centre.imageIndex % HOME_RECOMMEND_IMAGES.length]}
                        style={styles.searchResultImage}
                        resizeMode="cover"
                      />
                      {centre.supportsSen ? (
                        <View style={styles.searchResultSenBadge}>
                          <Feather name="check-circle" size={12} color="#222222" />
                          <Text style={styles.searchResultSenText}>SEN</Text>
                        </View>
                      ) : null}
                      <Pressable
                        accessibilityLabel={favourite ? "Remove from favourites" : "Add to favourites"}
                        hitSlop={10}
                        style={styles.searchResultHeart}
                        onPress={(event) => {
                          event.stopPropagation()
                          toggleCentreFavourite(centre.id)
                        }}
                      >
                        <Feather name="heart" size={25} color="#FFFFFF" fill={favourite ? "#E22255" : "transparent"} />
                      </Pressable>
                    </View>
                    <View style={styles.searchResultBody}>
                      <View style={styles.searchResultTitleRow}>
                        <Text style={styles.searchResultTitle} numberOfLines={1}>{centre.name}</Text>
                        {centre.rating > 0 ? (
                          <View style={styles.ratingRow}>
                            <MaterialCommunityIcons name="star" size={15} color="#222222" />
                            <Text style={styles.searchResultRating}>{centre.rating.toFixed(2)}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.searchResultMeta}>${centre.priceFrom} {tMain(locale).lesson} · {centre.location}</Text>
                    </View>
                  </Pressable>
                )
              })}
              {!filteredCentres.length ? (
                <View style={styles.searchEmptyState}>
                  <Feather name="search" size={28} color="#A3A3A3" />
                  <Text style={styles.searchEmptyTitle}>No centres found</Text>
                  <Text style={styles.searchEmptyText}>Try another category, location, or search word.</Text>
                </View>
              ) : null}
            </View>
          </>
        ) : (
          <>
            <View style={styles.searchCategoryGrid}>
              {categories.map((category) => (
                <Pressable
                  key={category}
                  style={[styles.searchCategoryCard, { backgroundColor: SEARCH_CATEGORY_COLORS[category] }]}
                  onPress={() => selectCategory(category)}
                >
                  <Image source={SEARCH_CATEGORY_IMAGES[category]} style={styles.searchCategoryImage} resizeMode="cover" />
                  <Text style={styles.searchCategoryText}>{categoryLabel(category)}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={styles.searchBannerBtn}
              onPress={() =>
                setFlowAppState((prev) => ({
                  ...prev,
                  selectedCategory: null,
                  searchQuery: locale === "en" ? "high school" : "中學",
                }))
              }
            >
              <Image source={SEARCH_BANNER_CENTRE} style={styles.searchBannerImage} resizeMode="cover" />
              <View style={styles.searchBannerOverlay} />
              <Text style={styles.searchBannerText}>{t.centreCourses}</Text>
            </Pressable>

            <Pressable
              style={styles.searchBannerBtn}
              onPress={() => navigation.navigate("ReservationApp")}
            >
              <Image source={SEARCH_BANNER_PARENT} style={styles.searchBannerImage} resizeMode="cover" />
              <View style={[styles.searchBannerOverlay, styles.searchBannerOverlayTeal]} />
              <Text style={styles.searchBannerText}>{t.parentWorkshop}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function programBelongsToCentre(program: FlowAppState["programs"][number], centre: FlowAppState["centres"][number]) {
  return program.centreId ? program.centreId === centre.id : centre.categories.includes(program.category)
}

function CentreDetailScreen({
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const scrollRef = useRef<ScrollView>(null)
  const { favourites, favouritesAvailable, toggleFavourite } = useAccountData()
  const centre = flowAppState.centres.find((item) => item.id === flowAppState.selectedCentreId) || null
  if (!centre) {
    return (
      <SafeAreaView style={styles.centreDetailScreen} edges={["top", "bottom"]}>
        <Text style={styles.programListEmpty}>Choose a centre from search to see its details.</Text>
      </SafeAreaView>
    )
  }
  const favourite = favourites.some((item) => item.item_type === "centre" && String(item.item_id) === centre.id)
  const category = centre.categories[0] as keyof typeof SEARCH_CATEGORY_IMAGES
  const suggestedCentres = flowAppState.centres.filter((item) => item.id !== centre.id).slice(0, 3)
  const relatedProgram = flowAppState.programs.find((program) => programBelongsToCentre(program, centre))
  const featureCopy: Record<string, { icon: "shield-check-outline" | "account-group-outline" | "medal-outline" | "human-male-board"; title: string; description: string }> = {
    sen: { icon: "shield-check-outline", title: "SEN-inclusive", description: "SEN-friendly facilities and teaching for children with different learning needs." },
    small_class: { icon: "account-group-outline", title: "Small Class Size", description: "Smaller class groups for more focused attention and interaction." },
    exam: { icon: "medal-outline", title: "Exam / Certificate Pathway", description: "Supports recognised exams, graded levels, or certificate preparation." },
    performance: { icon: "human-male-board", title: "Performance Opportunity", description: "Offers chances to perform, showcase, compete, or present work." },
  }
  const services = (centre.features || []).map((feature) => featureCopy[feature]).filter(Boolean)

  return (
    <SafeAreaView style={styles.centreDetailScreen} edges={["top", "bottom"]}>
      <ScrollView
        ref={scrollRef}
        style={styles.page}
        contentContainerStyle={styles.centreDetailScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centreDetailHeroWrap}>
          <Image
            source={centre.imageUrl ? { uri: centre.imageUrl } : HOME_RECOMMEND_IMAGES[centre.imageIndex % HOME_RECOMMEND_IMAGES.length]}
            style={styles.centreDetailHero}
            resizeMode="cover"
          />
          <Pressable
            accessibilityLabel="Back"
            style={[styles.centreDetailRoundButton, styles.centreDetailBackButton]}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={18} color="#222222" />
          </Pressable>
          <View style={styles.centreDetailHeroActions}>
            <Pressable
              accessibilityLabel="Share centre"
              style={styles.centreDetailRoundButton}
              onPress={() => Share.share({ message: `${centre.detailName || centre.name} - ${centre.address}` })}
            >
              <Feather name="share-2" size={15} color="#222222" />
            </Pressable>
            <Pressable accessibilityLabel="Message centre" style={styles.centreDetailRoundButton} onPress={() => navigation.navigate("InboxApp")}>
              <Feather name="message-circle" size={15} color="#222222" />
            </Pressable>
            <Pressable
              accessibilityLabel="Favourite centre"
              style={styles.centreDetailRoundButton}
              onPress={() => {
                const id = Number(centre.id)
                if (!favouritesAvailable || !Number.isInteger(id)) {
                  Alert.alert("Favourites", "Saving favourites isn't available yet.")
                  return
                }
                toggleFavourite("centre", id).catch((err) => Alert.alert("Favourites", errorMessage(err)))
              }}
            >
              <MaterialCommunityIcons name={favourite ? "heart" : "heart-outline"} size={18} color={favourite ? "#E22255" : "#222222"} />
            </Pressable>
          </View>
        </View>

        <View style={styles.centreDetailContent}>
          <View style={styles.centreDetailTitleRow}>
            <View style={styles.centreDetailLogoWrap}>
              <Image source={SEARCH_CATEGORY_IMAGES[category]} style={styles.centreDetailLogo} resizeMode="cover" />
            </View>
            <Text style={styles.centreDetailTitle}>{centre.detailName || centre.name}</Text>
          </View>
          <View style={styles.centreDetailRatingRow}>
            {centre.rating > 0 ? (
              <>
                <MaterialCommunityIcons name="star" size={15} color="#222222" />
                <Text style={styles.centreDetailRating}>{centre.rating.toFixed(1)}</Text>
                <Text style={styles.centreDetailReviewSeparator}>·</Text>
              </>
            ) : null}
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("ReviewApp")}>
              <Text style={styles.centreDetailReviewLink}>{centre.reviewCount > 0 ? `${centre.reviewCount} reviews` : "No reviews yet"}</Text>
            </Pressable>
          </View>
          <View style={styles.centreDetailAddressRow}>
            <Feather name="map-pin" size={14} color="#4B5563" />
            <Text style={styles.centreDetailAddress}>{centre.address}</Text>
          </View>

          <Text style={styles.centreDetailDescription}>
            {centre.description || "This centre has not added a description yet."}
          </Text>

          <View style={styles.centreDetailDivider} />
          <Text style={styles.centreDetailSectionTitle}>Members</Text>
          {(centre.members || []).length === 0 ? (
            <Text style={styles.programListEmpty}>No team members are listed for this centre yet.</Text>
          ) : (
            <View style={styles.centreDetailMembersRow}>
              {(centre.members || []).map((member) => (
                <Pressable
                  key={member.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${member.name} member profile`}
                  style={styles.centreDetailMember}
                  onPress={() => navigation.navigate("MemberProfileApp", { memberId: member.id })}
                >
                  <Image source={{ uri: member.photoUrl || FIGMA_ASSETS.reservation.coach }} style={styles.centreDetailMemberImage} />
                  <Text style={styles.centreDetailMemberName}>{member.name}</Text>
                  <Text style={styles.centreDetailMemberRole}>{member.role}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.centreDetailDivider} />
          <View style={styles.centreDetailServices}>
            {services.length === 0 ? (
              <Text style={styles.programListEmpty}>No extra services are listed for this centre yet.</Text>
            ) : services.map((service) => (
              <View key={service.title} style={styles.centreDetailServiceRow}>
                <MaterialCommunityIcons name={service.icon} size={24} color="#343434" />
                <View style={styles.centreDetailServiceCopy}>
                  <Text style={styles.centreDetailServiceTitle}>{service.title}</Text>
                  <Text style={styles.centreDetailServiceDescription}>{service.description}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.centreDetailDivider} />
          <View style={styles.centreDetailMap}>
            <View style={[styles.centreDetailMapRoad, styles.centreDetailMapRoadHorizontal]} />
            <View style={[styles.centreDetailMapRoad, styles.centreDetailMapRoadVertical]} />
            <Text style={[styles.centreDetailMapLabel, { top: 18, left: 16 }]}>Central</Text>
            <Text style={[styles.centreDetailMapLabel, { bottom: 18, right: 18 }]}>{centre.location}</Text>
            <View style={styles.centreDetailMapPin}>
              <MaterialCommunityIcons name="map-marker" size={26} color="#FFFFFF" />
            </View>
          </View>

          <Text style={styles.centreDetailSectionTitle}>Suggested Centre</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.centreDetailSuggestions}>
            {suggestedCentres.map((suggested) => (
              <Pressable
                key={suggested.id}
                style={styles.centreDetailSuggestionCard}
                onPress={() => {
                  setFlowAppState((prev) => ({ ...prev, selectedCentreId: suggested.id }))
                  scrollRef.current?.scrollTo({ y: 0, animated: true })
                }}
              >
                <View style={styles.centreDetailSuggestionImageWrap}>
                  <Image
                    source={HOME_RECOMMEND_IMAGES[suggested.imageIndex % HOME_RECOMMEND_IMAGES.length]}
                    style={styles.centreDetailSuggestionImage}
                    resizeMode="cover"
                  />
                  {suggested.supportsSen ? (
                    <View style={styles.centreDetailSuggestionBadge}>
                      <Feather name="check-circle" size={10} color="#222222" />
                      <Text style={styles.centreDetailSuggestionBadgeText}>SEN</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.centreDetailSuggestionBody}>
                  <View style={styles.centreDetailSuggestionTitleRow}>
                    <Text style={styles.centreDetailSuggestionTitle} numberOfLines={1}>{suggested.name}</Text>
                    <View style={styles.ratingRow}>
                      <MaterialCommunityIcons name="star" size={12} color="#222222" />
                      <Text style={styles.centreDetailSuggestionRating}>{suggested.rating.toFixed(2)}</Text>
                    </View>
                  </View>
                  <Text style={styles.centreDetailSuggestionMeta}>${suggested.priceFrom} course · {suggested.location}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </ScrollView>

      <View style={styles.centreDetailFooter}>
        <View>
          <Text style={styles.centreDetailFooterPrice}>From ${centre.priceFrom} class</Text>
          <Text style={styles.centreDetailFooterAvailability}>
            {flowAppState.programs.filter((program) => programBelongsToCentre(program, centre)).length} programs available
          </Text>
        </View>
        <Pressable
          style={styles.centreDetailProgramsButton}
          disabled={!relatedProgram}
          onPress={() => {
            if (!relatedProgram) return
            navigation.navigate("ProgramListApp")
          }}
        >
          <Text style={styles.centreDetailProgramsButtonText}>Programs</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

function ProgramListScreen({
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const { classes } = useAccountData()
  const centre = flowAppState.centres.find((item) => item.id === flowAppState.selectedCentreId) || null
  const programs = centre ? flowAppState.programs.filter((program) => programBelongsToCentre(program, centre)) : []
  const programCards = programs.map((program) => ({
    key: program.id,
    program,
    schedules: schedulesForProgram(program, classes).length,
  }))

  return (
    <SafeAreaView style={styles.programListScreen} edges={["top", "bottom"]}>
      <View style={styles.programListHeader}>
        <Pressable
          accessibilityLabel="Back"
          hitSlop={10}
          style={styles.programListBackButton}
          onPress={() => navigation.goBack()}
        >
          <Feather name="arrow-left" size={19} color="#777777" />
        </Pressable>
        <Text style={styles.programListHeaderTitle}>Program</Text>
        <View style={styles.programListHeaderSpacer} />
      </View>

      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.programListContent}
        showsVerticalScrollIndicator={false}
      >
        {!programCards.length ? (
          <Text style={styles.programListEmpty}>No programs are available for this centre yet.</Text>
        ) : null}
        {programCards.map(({ key, program, schedules }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`Open ${program.title}`}
            style={styles.programListCard}
            onPress={() => {
              setFlowAppState((prev) => ({ ...prev, selectedProgramId: program.id }))
              navigation.navigate("ClassOptionApp")
            }}
          >
            <Image
              source={program.imageUrl ? { uri: program.imageUrl } : { uri: FIGMA_ASSETS.reservation.program }}
              style={styles.programListImage}
              resizeMode="cover"
            />
            <View style={styles.programListCardBody}>
              <View style={styles.programListTitleRow}>
                <Text style={styles.programListTitle} numberOfLines={1}>{program.title}</Text>
                <Text style={styles.programListSchedules}>{schedules ? `${schedules} schedules` : "Schedule TBC"}</Text>
              </View>
              <View style={styles.programListMetaRow}>
                <Text style={styles.programListMeta}>
                  <Text style={styles.programListPrice}>From ${program.price}</Text>
                  {" lesson"}
                </Text>
                {program.ageTag ? (
                  <>
                    <View style={styles.figmaDot} />
                    <Text style={styles.programListAge}>{program.ageTag}</Text>
                  </>
                ) : null}
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

function LessonDateRows({ dates }: { dates: LessonDate[] }) {
  return (
    <View style={styles.classOptionLessonList}>
      <Text style={styles.classOptionLessonHeading}>Lesson dates</Text>
      {dates.map((lessonDate) => (
        <View key={lessonDate.lesson} style={styles.classOptionLessonRow}>
          <Text style={styles.classOptionLessonNumber}>{lessonDate.lesson}</Text>
          <View style={styles.figmaDot} />
          <View style={styles.classOptionLessonCopy}>
            <Text style={styles.classOptionLessonDate}>
              {lessonDate.dateLabel}{lessonDate.weekday ? `, ${lessonDate.weekday}` : ""}
            </Text>
            <Text style={styles.classOptionLessonTime}>{lessonDate.time}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

function formatAmount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
}

function ZCareWord({ style }: { style?: StyleProp<TextStyle> }) {
  return (
    <Text style={[styles.zCareWord, style]}>
      <Text style={styles.zCareMark}>z</Text>care
    </Text>
  )
}

function ClassOptionScreen({
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const { classes } = useAccountData()
  const active = flowAppState.programs.find((p) => p.id === flowAppState.selectedProgramId) || null
  const [expandedOptionIds, setExpandedOptionIds] = useState<string[]>([])
  const optionAvatars = [
    FIGMA_ASSETS.reservation.host,
    FIGMA_ASSETS.reservation.coach,
    FIGMA_ASSETS.reservation.child,
    FIGMA_ASSETS.reservation.host,
  ]
  const options = active ? schedulesForProgram(active, classes) : []

  const toggleOptionExpanded = (optionId: string) => {
    setExpandedOptionIds((current) =>
      current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId],
    )
  }

  return (
    <SafeAreaView style={styles.classOptionScreen} edges={["top", "bottom"]}>
      <View style={styles.programListHeader}>
        <Pressable
          accessibilityLabel="Back"
          hitSlop={10}
          style={styles.programListBackButton}
          onPress={() => navigation.goBack()}
        >
          <Feather name="arrow-left" size={19} color="#777777" />
        </Pressable>
        <Text style={styles.programListHeaderTitle}>Class Option</Text>
        <View style={styles.programListHeaderSpacer} />
      </View>

      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.classOptionContent}
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={active?.imageUrl ? { uri: active.imageUrl } : { uri: FIGMA_ASSETS.reservation.program }}
          style={styles.classOptionHero}
          resizeMode="cover"
        />
        <Text style={styles.classOptionTitle}>{active?.title || "Program"}</Text>
        <Text style={styles.classOptionDescription}>
          {active?.intro || "This program does not have a description yet."}
        </Text>
        {options.length === 0 ? (
          <Text style={styles.programListEmpty}>No upcoming class times are published for this program yet.</Text>
        ) : null}
        <View style={styles.classOptionDivider} />

        {options.map((option) => {
          const datesExpanded = expandedOptionIds.includes(option.id)
          return (
          <View key={option.id} style={styles.classOptionCard}>
            <View style={styles.classOptionScheduleTitle}>
              <Text style={styles.classOptionScheduleCount}>{option.lessonCount} lessons</Text>
              <View style={styles.figmaDot} />
              <Text style={styles.classOptionScheduleRange}>{option.dateRange}</Text>
            </View>

            <View style={styles.classOptionAttendeeRow}>
              <View style={styles.classOptionGoingGroup}>
                <View style={styles.classOptionAvatarStack}>
                  {optionAvatars.map((avatar, index) => (
                    <Image
                      key={`${option.id}-avatar-${index}`}
                      source={{ uri: avatar }}
                      style={[styles.classOptionAvatar, index === 0 ? null : styles.classOptionAvatarOverlap]}
                      resizeMode="cover"
                    />
                  ))}
                </View>
                <Text style={styles.classOptionGoingText}>+{option.goingCount} Going</Text>
              </View>
              <Text style={styles.classOptionSpotsText}>{option.spotsLeft} spots left</Text>
            </View>

            <View style={styles.classOptionMetaRow}>
              <Feather name="globe" size={14} color="#6B6B6B" />
              <Text style={styles.classOptionMetaText}>{option.language}</Text>
            </View>
            <View style={styles.classOptionMetaRow}>
              <Feather name="map-pin" size={14} color="#6B6B6B" />
              <Text style={styles.classOptionMetaText}>{option.address}</Text>
            </View>

            <Text style={styles.classOptionPriceText}>
              {option.originalPrice ? (
                <Text style={styles.classOptionPriceOriginal}>${option.originalPrice} </Text>
              ) : null}
              <Text style={styles.classOptionPrice}>${option.price}</Text>
              {" x "}{option.lessonCount} lessons
            </Text>

            <View style={styles.classOptionFooterRow}>
              <Text style={styles.classOptionTotalText}>
                ${formatAmount(option.price * option.lessonCount)} total
              </Text>
              <View style={styles.classOptionCoachRow}>
                <Image
                  source={{ uri: FIGMA_ASSETS.reservation.coach }}
                  style={styles.classOptionCoachAvatar}
                  resizeMode="cover"
                />
                <Text style={styles.classOptionCoachText}>By {option.coachName}</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={datesExpanded ? "Hide full dates" : "View full dates"}
              accessibilityState={{ expanded: datesExpanded }}
              style={styles.classOptionDatesRow}
              onPress={() => toggleOptionExpanded(option.id)}
            >
              <Text style={styles.classOptionDatesText}>
                {datesExpanded ? "Hide full dates" : "View full dates"}
              </Text>
              <Feather
                name={datesExpanded ? "chevron-up" : "chevron-down"}
                size={16}
                color="#5E5E5E"
              />
            </Pressable>
            {datesExpanded ? (
              <>
                <View style={styles.classOptionCardDivider} />
                <LessonDateRows dates={option.lessonDates} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Enroll in ${option.lessonCount} lessons starting ${option.dateRange}`}
                  style={styles.classOptionReserveButton}
                  onPress={() => {
                    setFlowAppState((prev) => ({ ...prev, selectedProgramId: active?.id || prev.selectedProgramId }))
                    navigation.navigate("ReservationApp", { schedule: option })
                  }}
                >
                  <Text style={styles.classOptionReserveButtonText}>Enroll</Text>
                </Pressable>
              </>
            ) : null}
          </View>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

function ReviewScreen({ navigation, flowAppState }: { navigation: any; flowAppState: FlowAppState }) {
  const centre = flowAppState.centres.find((item) => item.id === flowAppState.selectedCentreId) || null
  const [reviews,setReviews]=useState<{id:string;rating:number;date:string;author:string;body:string}[]>([])
  useEffect(()=>{if(!centre)return;let active=true;apiRequest<{data:typeof reviews}>(`/reviews?center_id=${encodeURIComponent(centre.id)}`).then(r=>{if(active)setReviews(r.data)}).catch(e=>Alert.alert("Reviews",errorMessage(e)));return()=>{active=false}},[centre?.id])

  return (
    <SafeAreaView style={styles.reviewScreen} edges={["top", "bottom"]}>
      <View style={styles.reviewHeader}>
        <Pressable
          accessibilityLabel="Back"
          hitSlop={10}
          style={styles.reviewBackButton}
          onPress={() => navigation.goBack()}
        >
          <Feather name="arrow-left" size={19} color="#777777" />
        </Pressable>
        <Text style={styles.reviewHeaderTitle}>Review</Text>
        <View style={styles.reviewHeaderSpacer} />
      </View>

      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.reviewContent}
        showsVerticalScrollIndicator={false}
      >
        {reviews.length === 0 ? (
          <Text style={styles.programListEmpty}>
            {centre ? `${centre.name} has no reviews yet.` : "Reviews aren't available yet."}
          </Text>
        ) : null}
        {reviews.map((review) => (
          <View key={review.id} style={styles.reviewCard}>
            <View style={styles.reviewCardHeader}>
              <View style={styles.reviewAuthorGroup}>
                <View style={styles.reviewAuthorRow}>
                  <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.reviewAvatar} resizeMode="cover" />
                  <Text style={styles.reviewAuthor}>{review.author}</Text>
                </View>
                <View style={styles.reviewScoreRow} accessibilityLabel={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, index) => (
                    <MaterialCommunityIcons key={index} name={index < review.rating ? "star" : "star-outline"} size={16} color="#222222" />
                  ))}
                  <Text style={styles.reviewScore}>{review.rating}</Text>
                </View>
              </View>
              <Text style={styles.reviewDate}>{review.date}</Text>
            </View>
            <Text style={styles.reviewBody}>{review.body}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

function MemberProfileScreen({ navigation, route, flowAppState }: { navigation: any; route: { params: MemberProfileRoute }; flowAppState: FlowAppState }) {
  const member = flowAppState.centres.flatMap((centre) => centre.members || []).find((item) => item.id === route.params?.memberId) || null
  const centre = flowAppState.centres.find((item) => (item.members || []).some((memberRow) => memberRow.id === route.params?.memberId))

  const [portfolio,setPortfolio]=useState<{bio:string;skills:string[];accreditations:{id:string;skill:string;result:string;year:string;organisation:string}[];experiences:{id:string;position:string;from:string;to:string;workplace:string}[]}|null>(null)
  useEffect(()=>{if(!member||!centre)return;let active=true;apiRequest<{data:NonNullable<typeof portfolio>}>(`/centers/${centre.id}/members/${member.id}/profile`).then(r=>{if(active)setPortfolio(r.data)}).catch(()=>{});return()=>{active=false}},[member?.id,centre?.id])

  return (
    <SafeAreaView style={styles.memberProfileScreen} edges={["top", "bottom"]}>
      <View style={styles.memberProfileHeader}>
        <Pressable
          accessibilityLabel="Back"
          hitSlop={10}
          style={styles.memberProfileBackButton}
          onPress={() => navigation.goBack()}
        >
          <Feather name="arrow-left" size={18} color="#777777" />
        </Pressable>
        <Text style={styles.memberProfileHeaderTitle}>Member Profile</Text>
        <View style={styles.memberProfileHeaderSpacer} />
      </View>

      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.memberProfileContent}
        showsVerticalScrollIndicator={false}
      >
        {!member ? (
          <Text style={styles.programListEmpty}>This coach profile isn't available.</Text>
        ) : (
          <>
            <View style={styles.memberProfileSummaryCard}>
              <View style={styles.memberProfileIdentityRow}>
                <View style={styles.memberProfilePhotoCol}>
                  <Image source={{ uri: member.photoUrl || FIGMA_ASSETS.reservation.coach }} style={styles.memberProfileAvatar} resizeMode="cover" />
                  <Text style={styles.memberProfileName}>{member.name}</Text>
                </View>
                <View style={styles.memberProfileIdentityCopy}>
                  <Text style={styles.memberProfileYear}>—</Text>
                  <Text style={styles.memberProfileYearLabel}>Years on ClassZ</Text>
                  <View style={styles.memberProfileRule} />
                  <Text style={styles.memberProfileCentre}>{centre?.name || "Centre not listed"}</Text>
                </View>
              </View>
            </View>
            <Text style={styles.memberProfileBio}>
              {portfolio?.bio || "This coach has not added a description yet."}
            </Text>
            <Text style={styles.memberProfileSection}>Skills</Text>
            {portfolio?.skills.length ? portfolio.skills.map((skill) => (
              <Text key={skill} style={styles.memberProfileSkill}>{skill}</Text>
            )) : <Text style={styles.memberProfileMuted}>No skills listed yet.</Text>}
            <Text style={styles.memberProfileSection}>Accreditation</Text>
            {portfolio?.accreditations.length ? (
              <View style={styles.memberProfileSummaryCard}>
                {portfolio.accreditations.map((item) => (
                  <View key={item.id} style={styles.memberProfileAccreditation}>
                    <Text style={styles.memberProfileYearText}>{item.year || "—"}</Text>
                    <View style={styles.memberProfileAccreditationCopy}>
                      <Text style={styles.memberProfileSkill}>{item.skill}</Text>
                      {item.result ? <Text style={styles.memberProfileDetail}>{item.result}</Text> : null}
                      {item.organisation ? <Text style={styles.memberProfileMuted}>{item.organisation}</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
            ) : <Text style={styles.memberProfileMuted}>No accreditations listed yet.</Text>}
            {portfolio?.experiences.length ? (
              <>
                <Text style={styles.memberProfileSection}>Experience</Text>
                {portfolio.experiences.map((item) => (
                  <View key={item.id} style={styles.memberProfileSkillBlock}>
                    <Text style={styles.memberProfileSkill}>{item.position}</Text>
                    <Text style={styles.memberProfileDetail}>{item.from} – {item.to}</Text>
                    <Text style={styles.memberProfileMuted}>{item.workplace}</Text>
                  </View>
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

type ScheduleView = "calendar" | "upcoming"

function accountAvatarUrl(account?: { photo_url?: string | null } | null) {
  return assetUrl(account?.photo_url) || FIGMA_ASSETS.reservation.coach
}

function formatScheduleClock(raw?: string | null) {
  if (!raw) return ""
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(" ", "")
}

function formatScheduleRange(start?: string | null, end?: string | null) {
  const from = formatScheduleClock(start)
  const to = formatScheduleClock(end)
  if (from && to) return `${from}-${to}`
  return from || "TBC"
}

function formatScheduleDate(raw?: string | null) {
  if (!raw) return ""
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit" })
}

function orderDateRange(order: { date_range?: string | null; starts_on?: string | null; ends_on?: string | null }) {
  if (order.date_range?.trim()) return order.date_range.trim()
  const start = formatScheduleDate(order.starts_on)
  const end = formatScheduleDate(order.ends_on)
  if (start && end) return `${start} - ${end}`
  return start || end
}

function orderLessonRows(values?: string[] | null): LessonDate[] {
  return (values || []).filter(Boolean).map((raw, index) => {
    const parsed = new Date(raw)
    if (Number.isNaN(parsed.getTime())) return { lesson: index + 1, dateLabel: raw, weekday: "", time: "" }
    const dateLabel = parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    const weekday = parsed.toLocaleDateString("en-US", { weekday: "short" })
    const hasClock = /T\d{2}:\d{2}|\d{1,2}:\d{2}\s*(AM|PM)/i.test(raw)
    const time = hasClock
      ? parsed.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(" ", "")
      : ""
    return { lesson: index + 1, dateLabel, weekday, time }
  })
}

function dateKey(raw?: string | Date | null) {
  const d = raw instanceof Date ? raw : raw ? new Date(raw) : null
  if (!d || Number.isNaN(d.getTime())) return ""
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function courseSessions(
  classes: { id: number; name: string; start_time: string | null; end_time: string | null; location: string | null; program_code: string | null }[],
  programCode?: string | null,
  fallback?: { name?: string | null; start_time?: string | null; end_time?: string | null; location?: string | null },
) {
  const code = String(programCode || "").trim().toLowerCase()
  const sessions = code
    ? classes
        .filter((row) => String(row.program_code || "").trim().toLowerCase() === code)
        .slice()
        .sort((a, b) => String(a.start_time || "").localeCompare(String(b.start_time || "")))
    : []
  if (sessions.length) return sessions
  return [{
    id: 0,
    name: fallback?.name || "",
    start_time: fallback?.start_time || null,
    end_time: fallback?.end_time || null,
    location: fallback?.location || null,
    program_code: programCode || null,
  }]
}

function ScheduleAvatarCluster({ images }: { images: string[] }) {
  const faces = (images.length ? images : [FIGMA_ASSETS.reservation.child]).slice(0, 3)
  const slots = [
    { left: 17, top: 11 },
    { left: 6, top: 0 },
    { left: 0, top: 17 },
  ]
  return (
    <View style={styles.scheduleAvatarCluster}>
      {faces.map((image, index) => (
        <Image
          key={`cluster-${index}`}
          source={{ uri: image }}
          style={[styles.scheduleClusterFace, { left: slots[index].left, top: slots[index].top, zIndex: 3 - index }]}
          resizeMode="cover"
        />
      ))}
    </View>
  )
}

function buildMonthCells(year: number, month: number) {
  const mondayOffset = (new Date(year, month, 1).getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(year, month, 1 - mondayOffset + index)
    return { day: date.getDate(), date, outside: date.getMonth() !== month }
  })
}

function CalendarTabScreen({ navigation, flowAppState }: { navigation: any; flowAppState: FlowAppState }) {
  const { enrollments, trials, classes } = useAccountData()
  const [view, setView] = useState<ScheduleView>("upcoming")
  const [selectedScheduleChildId, setSelectedScheduleChildId] = useState<string | null>(null)
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false)
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selectedDateKey, setSelectedDateKey] = useState(() => dateKey(new Date()))
  const children = flowAppState.students
  const selectedStudent = selectedStudentOf(flowAppState, selectedScheduleChildId || flowAppState.selectedStudentId)
  const showingAllChildren = selectedScheduleChildId === null
  const colors = CALENDAR_KIT_COLORS
  const childColor = (childId: string) => {
    const index = Math.max(0, children.findIndex((child) => child.id === childId))
    return colors[index % colors.length]
  }
  const scheduleItems = [] as {
    id: string
    childId: string
    enrollmentId?: string
    time: string
    date: string
    dateKey: string
    title: string
    lesson: string
    child: string
    childImage: string
    image: string
    color: string
    location: string
  }[]
  const seenEnrollmentGroups = new Set<string>()
  enrollments.forEach((item, index) => {
    const child = selectedStudentOf(flowAppState, item.profile_id)
    const group = `${item.profile_id || child.id}:${item.class?.program_code || item.id}`
    if (seenEnrollmentGroups.has(group)) return
    seenEnrollmentGroups.add(group)
    const sessions = courseSessions(classes, item.class?.program_code, item.class)
    sessions.forEach((session, lessonIndex) => {
      scheduleItems.push({
        id: `enroll-${item.id}-${session.id || lessonIndex}`,
        enrollmentId: String(item.class?.id) === String(session.id) ? item.id : enrollments.find(e=>e.profile_id===item.profile_id&&String(e.class?.id)===String(session.id))?.id,
        childId: item.profile_id || child.id,
        time: formatScheduleRange(session.start_time, session.end_time),
        date: formatScheduleDate(session.start_time),
        dateKey: dateKey(session.start_time),
        title: session.name || item.class?.name || "Class",
        lesson: `Lesson ${lessonIndex + 1} of ${sessions.length}`,
        child: item.user_name || child.name,
        childImage: child.image,
        image: FIGMA_ASSETS.reservation.program,
        color: childColor(item.profile_id || child.id),
        location: session.location || item.class?.location || "",
      })
    })
  })
  const seenTrialGroups = new Set<string>()
  trials.forEach((item, index) => {
    const child = flowAppState.students.find((student) =>
      student.name.trim().toLowerCase() === String(item.full_name || "").trim().toLowerCase(),
    ) || EMPTY_STUDENT
    const group = `${child.id}:${item.program_code || item.id}`
    if (seenTrialGroups.has(group)) return
    seenTrialGroups.add(group)
    const sessions = courseSessions(classes, item.program_code, {
      name: item.class_name,
      start_time: item.preferred_datetime,
      end_time: item.preferred_end_datetime,
      location: item.location,
    })
    sessions.forEach((session, lessonIndex) => {
      scheduleItems.push({
        id: `trial-${item.id}-${session.id || lessonIndex}`,
        childId: child.id,
        time: formatScheduleRange(session.start_time, session.end_time),
        date: formatScheduleDate(session.start_time || item.applied_date),
        dateKey: dateKey(session.start_time || item.applied_date),
        title: session.name || item.class_name || "Trial class",
        lesson: `Trial · lesson ${lessonIndex + 1} of ${sessions.length} · ${item.status}`,
        child: child.name || item.full_name || "",
        childImage: child.image,
        image: FIGMA_ASSETS.reservation.program,
        color: childColor(child.id),
        location: session.location || item.location || "",
      })
    })
  })
  scheduleItems.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.time.localeCompare(b.time))
  const scopedItems = showingAllChildren
    ? scheduleItems
    : scheduleItems.filter((item) => item.childId === selectedScheduleChildId)
  const todayKey = dateKey(new Date())
  const visibleItems = view === "calendar"
    ? scopedItems.filter((item) => item.dateKey === selectedDateKey)
    : scopedItems.filter((item) => item.dateKey >= todayKey)
  const selectedDateLabel = (() => {
    const [year, month, day] = selectedDateKey.split("-").map(Number)
    if (!year || !month || !day) return "Selected day"
    return new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
  })()

  function moveMonth(offset: number) {
    const next = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + offset, 1)
    const nextMonthKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`
    setMonthCursor(next)
    setSelectedDateKey((prev) => (prev.startsWith(nextMonthKey) ? prev : dateKey(next)))
  }
  const monthCells = buildMonthCells(monthCursor.getFullYear(), monthCursor.getMonth())
  const monthLabel = monthCursor.toLocaleDateString("en-US", { month: "long" })
  const childAvatars = children.slice(0, 3).map((child) => child.image)

  return (
    <SafeAreaView style={styles.scheduleScreen} edges={["top"]}>
      <ScrollView style={styles.page} contentContainerStyle={styles.scheduleContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.scheduleTitle}>Schedule</Text>

        <View style={styles.scheduleScopeRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select child schedule"
            accessibilityState={{ expanded: scopeMenuOpen }}
            style={styles.scheduleScopeButton}
            onPress={() => setScopeMenuOpen((open) => !open)}
          >
            {showingAllChildren ? (
              <ScheduleAvatarCluster images={childAvatars} />
            ) : (
              <Image source={{ uri: selectedStudent.image }} style={styles.scheduleScopeAvatar} resizeMode="cover" />
            )}
            <Text style={styles.scheduleScopeText}>{showingAllChildren ? "All" : selectedStudent.name}</Text>
            <Feather name={scopeMenuOpen ? "chevron-up" : "chevron-down"} size={20} color="#333333" />
          </Pressable>
          {view === "upcoming" ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => navigation.navigate("TransactionsApp")}
            >
              <Text style={styles.scheduleTransactions}>Transactions</Text>
            </Pressable>
          ) : null}
        </View>

        {scopeMenuOpen ? (
          <View style={styles.scheduleScopeMenu}>
            <Pressable
              accessibilityRole="menuitem"
              style={styles.scheduleScopeMenuItem}
              onPress={() => {
                setSelectedScheduleChildId(null)
                setScopeMenuOpen(false)
              }}
            >
              <ScheduleAvatarCluster images={childAvatars} />
              <Text style={styles.scheduleScopeMenuName}>All</Text>
              {showingAllChildren ? <Feather name="check" size={18} color="#0ABAB5" /> : null}
            </Pressable>
            {children.map((child) => (
              <Pressable
                key={child.id}
                accessibilityRole="menuitem"
                style={styles.scheduleScopeMenuItem}
                onPress={() => {
                  setSelectedScheduleChildId(child.id)
                  setScopeMenuOpen(false)
                }}
              >
                <Image source={{ uri: child.image }} style={styles.scheduleScopeMenuSingleAvatar} resizeMode="cover" />
                <Text style={styles.scheduleScopeMenuName}>{child.name}</Text>
                {selectedScheduleChildId === child.id ? <Feather name="check" size={18} color="#0ABAB5" /> : null}
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.scheduleSegment}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: view === "calendar" }}
            style={[styles.scheduleSegmentButton, view === "calendar" ? styles.scheduleSegmentButtonActive : null]}
            onPress={() => setView("calendar")}
          >
            <Text style={styles.scheduleSegmentText}>Calendar</Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: view === "upcoming" }}
            style={[styles.scheduleSegmentButton, view === "upcoming" ? styles.scheduleSegmentButtonActive : null]}
            onPress={() => setView("upcoming")}
          >
            <Text style={styles.scheduleSegmentText}>Upcoming</Text>
          </Pressable>
        </View>

        {view === "calendar" ? (
          <View style={styles.scheduleCalendarCard}>
            <View style={styles.scheduleCalendarHeader}>
              <Pressable
                accessibilityLabel="Previous month"
                style={styles.scheduleMonthButton}
                onPress={() => moveMonth(-1)}
              >
                <Feather name="chevron-left" size={18} color="#777777" />
              </Pressable>
              <View style={styles.scheduleMonthTitleWrap}>
                <Text style={styles.scheduleMonthTitle}>{monthLabel}</Text>
                <Text style={styles.scheduleMonthYear}>{monthCursor.getFullYear()}</Text>
              </View>
              <Pressable
                accessibilityLabel="Next month"
                style={styles.scheduleMonthButton}
                onPress={() => moveMonth(1)}
              >
                <Feather name="chevron-right" size={18} color="#777777" />
              </Pressable>
            </View>
            <View style={styles.scheduleWeekRow}>
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <Text key={day} style={styles.scheduleWeekDay}>{day}</Text>
              ))}
            </View>
            <View style={styles.scheduleCalendarGrid}>
              {monthCells.map((cell, index) => {
                const key = dateKey(cell.date)
                const selected = key === selectedDateKey
                const dots = [...new Set(scopedItems.filter((item) => item.dateKey === key).map((item) => item.color))].slice(0, 3)
                return (
                  <Pressable
                    key={`${key}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}${dots.length ? ", has classes" : ""}`}
                    accessibilityState={{ selected }}
                    style={styles.scheduleDayCell}
                    onPress={() => {
                      setSelectedDateKey(key)
                      if (cell.outside) {
                        setMonthCursor(new Date(cell.date.getFullYear(), cell.date.getMonth(), 1))
                      }
                    }}
                  >
                    <View style={[styles.scheduleDayNumberWrap, selected ? styles.scheduleDaySelected : null]}>
                      <Text style={[
                        styles.scheduleDayNumber,
                        cell.outside ? styles.scheduleDayOutside : null,
                        selected ? styles.scheduleDayNumberSelected : null,
                      ]}>
                        {cell.day}
                      </Text>
                    </View>
                    <View style={styles.scheduleDayDots}>
                      {dots.map((color) => (
                        <View key={color} style={[styles.scheduleDayDot, { borderColor: color }]} />
                      ))}
                    </View>
                  </Pressable>
                )
              })}
            </View>
          </View>
        ) : (
          <Pressable accessibilityRole="button" style={styles.scheduleViewAll}>
            <Text style={styles.scheduleViewAllText}>View All</Text>
          </Pressable>
        )}

        <View style={styles.scheduleList}>
          {visibleItems.length === 0 ? (
            <Text style={styles.programListEmpty}>
              {children.length === 0
                ? "Add a child profile first, then booked classes will appear here."
                : view === "calendar"
                  ? `No classes on ${selectedDateLabel}.`
                  : "No upcoming classes found for this child yet."}
            </Text>
          ) : null}
          {visibleItems.map((item) => (
            <Pressable
              key={item.id}
              style={styles.scheduleCard}
              onPress={() => navigation.navigate("ScheduleClassDetailApp", {
                title: item.title,
                enrollmentId: item.enrollmentId,
                time: item.time,
                date: item.date,
                lesson: item.lesson,
                image: item.image,
                color: item.color,
                child: item.child,
                location: item.location,
                afterAttendance: Boolean(item.enrollmentId) && item.dateKey < todayKey,
              })}
            >
              <View style={styles.scheduleCardTimeRow}>
                <View style={[styles.scheduleCardDot, { borderColor: item.color }]} />
                <Text style={styles.scheduleCardTime}>{item.time}</Text>
                <View style={styles.figmaDot} />
                <Text style={styles.scheduleCardTime}>{item.date}</Text>
              </View>
              <View style={styles.scheduleCardMain}>
                <Image source={{ uri: item.image }} style={styles.scheduleCardImage} resizeMode="cover" />
                <View style={styles.scheduleCardCopy}>
                  <Text style={styles.scheduleCardTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.scheduleCardLesson}>{item.lesson}</Text>
                  {item.child ? (
                    <View style={styles.scheduleCardChildRow}>
                      <Image source={{ uri: item.childImage }} style={styles.scheduleCardChildAvatar} resizeMode="cover" />
                      <Text style={styles.scheduleCardChildName}>{item.child}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.scheduleCardCentre} numberOfLines={2}>{item.location || "Class location TBC"}</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function TransactionsScreen({ navigation }: { navigation: any }) {
  const { orders, loaded } = useAccountData()
  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Transactions" />
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.transactionsContent}
        showsVerticalScrollIndicator={false}
      >
        {loaded && orders.length === 0 ? (
          <Text style={styles.programListEmpty}>No transactions yet.</Text>
        ) : null}
        {orders.map((order) => {
          const title = order.package_name || order.order_id || `Order ${order.id}`
          const paid = /paid|success|complete/i.test(order.payment_status || "")
          const lessons = order.lesson_count ?? order.total_lessons
          const range = orderDateRange(order)
          const childName = order.child_name || order.student_name || ""
          const childPhoto = assetUrl(order.child_photo_url)
          const centre = order.center_name || order.centre || ""
          const image = assetUrl(order.image_url || order.photo_url)
          return (
            <Pressable
              key={String(order.id)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${title} transaction`}
              style={({ pressed }) => [styles.transactionCard, pressed ? styles.transactionCardPressed : null]}
              onPress={() => navigation.navigate("TransactionDetailApp", { transactionId: String(order.id) })}
            >
              <View style={styles.transactionTitleRow}>
                <Text style={styles.transactionTitle} numberOfLines={1}>{title}</Text>
                {paid ? <Text style={styles.transactionCompleted}>Completed</Text> : order.payment_status ? <Text style={styles.transactionCompleted}>{order.payment_status}</Text> : null}
              </View>
              <View style={styles.transactionMainRow}>
                {image ? <Image source={{ uri: image }} style={styles.transactionImage} resizeMode="cover" /> : <View style={styles.transactionImage} />}
                <View style={styles.transactionCopy}>
                  {lessons || range ? (
                    <Text style={styles.transactionSchedule}>
                      {lessons ? `${lessons} lesson${lessons === 1 ? "" : "s"}` : ""}
                      {lessons && range ? " · " : ""}
                      {range}
                    </Text>
                  ) : null}
                  <View style={styles.transactionChildRow}>
                    {childPhoto ? <Image source={{ uri: childPhoto }} style={styles.transactionChildImage} resizeMode="cover" /> : <View style={styles.transactionChildImage} />}
                    {childName ? <Text style={styles.transactionChildName}>{childName}</Text> : null}
                  </View>
                  {centre ? (
                    <View style={styles.transactionCentreRow}>
                      <Feather name="map-pin" size={16} color="#5E5E5E" />
                      <Text style={styles.transactionCentre}>{centre}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.transactionTotal}>${formatAmount(Number(order.total) || 0)} total</Text>
                </View>
              </View>
            </Pressable>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

function TransactionDetailScreen({
  navigation,
  route,
}: {
  navigation: any
  route: { params: { transactionId: string } }
  flowAppState: FlowAppState
}) {
  const { orders } = useAccountData()
  const order = orders.find((item) => String(item.id) === route.params.transactionId || item.order_id === route.params.transactionId)

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Transaction Detail" />
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.transactionDetailContent}
        showsVerticalScrollIndicator={false}
      >
        {!order ? (
          <Text style={styles.programListEmpty}>This transaction could not be found.</Text>
        ) : (
          <>
          <View style={styles.classDetailProgramCard}>
            <View style={styles.classDetailProgramRow}>
              {assetUrl(order.image_url || order.photo_url) ? (
                <Image source={{ uri: assetUrl(order.image_url || order.photo_url) || "" }} style={styles.classDetailProgramImage} resizeMode="cover" />
              ) : (
                <View style={styles.classDetailProgramImage} />
              )}
              <View style={styles.classDetailProgramCopy}>
                <Text style={styles.classDetailProgramTitle}>{order.package_name || order.order_id || "Order"}</Text>
                {(order.lesson_count ?? order.total_lessons) ? <Text style={styles.classDetailLesson}>{`${order.lesson_count ?? order.total_lessons} lessons`}</Text> : null}
              </View>
            </View>
          </View>
          <Text style={styles.classDetailSectionTitle}>Hosted by</Text>
          <View style={styles.classDetailPersonRow}>
            <View style={styles.classDetailAvatar} />
            {(order.host_name || order.center_name || order.centre) ? <Text style={styles.classDetailPersonNameFill}>{order.host_name || order.center_name || order.centre}</Text> : null}
          </View>
          <Text style={styles.classDetailSectionTitle}>Booking for</Text>
          <View style={styles.classDetailPersonRow}>
            {assetUrl(order.child_photo_url) ? (
              <Image source={{ uri: assetUrl(order.child_photo_url) || "" }} style={styles.classDetailAvatar} resizeMode="cover" />
            ) : (
              <View style={styles.classDetailAvatar} />
            )}
            {(order.child_name || order.student_name) ? <Text style={styles.classDetailPersonNameFill}>{order.child_name || order.student_name}</Text> : null}
          </View>
          <View style={styles.transactionCard}>
            {(order.lesson_count ?? order.total_lessons) || orderDateRange(order) ? (
              <View style={styles.transactionDatesSummary}>
                {(order.lesson_count ?? order.total_lessons) ? (
                  <Text style={styles.transactionDatesCount}>{`${order.lesson_count ?? order.total_lessons} lessons`}</Text>
                ) : null}
                {(order.lesson_count ?? order.total_lessons) && orderDateRange(order) ? <View style={styles.figmaDot} /> : null}
                {orderDateRange(order) ? <Text style={styles.transactionDatesRange}>{orderDateRange(order)}</Text> : null}
              </View>
            ) : null}
            <View style={styles.reservationDivider} />
            {order.lesson_dates?.filter(Boolean).length ? (
              <LessonDateRows dates={orderLessonRows(order.lesson_dates)} />
            ) : (
              <>
                <Text style={styles.classOptionLessonHeading}>Lesson dates</Text>
                <Text style={styles.programListEmpty}>Lesson dates are not included on this order.</Text>
              </>
            )}
          </View>
          <Text style={styles.classDetailSectionTitle}>Payment Breakdown</Text>
          <View style={styles.reservationBreakdown}>
            <View style={styles.reservationBreakdownRow}>
              <Text style={styles.reservationBreakdownLabel}>Status</Text>
              <Text style={styles.reservationBreakdownValue}>{order.payment_status || "Pending"}</Text>
            </View>
            {order.token_count != null ? (
              <View style={styles.reservationBreakdownRow}>
                <Text style={styles.reservationBreakdownLabel}>Tokens</Text>
                <Text style={styles.reservationBreakdownValue}>{order.token_count}</Text>
              </View>
            ) : null}
            <View style={styles.reservationTotalRow}>
              <Text style={styles.reservationTotalLabel}>Total (HKD)</Text>
              <Text style={styles.reservationTotalValue}>${formatAmount(Number(order.total) || 0)}</Text>
            </View>
          </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function CompletedClassDetailScreen({
  navigation,
  route,
  flowAppState,
  token,
}: {
  token:string
  navigation: any
  route: { params: { transactionId: string; enrollmentId?:string } }
  flowAppState: FlowAppState
}) {
  const { orders,enrollments } = useAccountData()
  const enrollment=enrollments.find(e=>e.id===route.params.enrollmentId)
  const order = orders.find((item) => String(item.id) === route.params.transactionId)
  const transaction = {
    title: enrollment?.class.name || order?.package_name || order?.order_id || "Class",
    image: FIGMA_ASSETS.reservation.program,
    child: "",
    childImage: FIGMA_ASSETS.reservation.child,
  }
  const centre = flowAppState.centres.find((item) => item.id === flowAppState.selectedCentreId) || null
  const [rating, setRating] = useState(0)
  const [review, setReview] = useState("")
  const [submitting,setSubmitting]=useState(false)
  const [submitted,setSubmitted]=useState(false)

  return (
    <View style={styles.rateModalRoot}>
      <Pressable accessibilityLabel="Close rating" style={styles.rateModalBackdrop} onPress={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.rateModalSheet} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable accessibilityLabel="Close" style={styles.programListBackButton} onPress={() => navigation.goBack()}>
          <Feather name="x" size={16} color="#777777" />
        </Pressable>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.rateModalContent}>
          <Text style={styles.rateModalTitle}>How was your experience?</Text>
          <Text style={styles.rateModalHint}>Please take a moment to rate the overall program.</Text>
          <View style={styles.classDetailProgramCard}>
            <View style={styles.scheduleCardTimeRow}>
              <View style={[styles.scheduleCardDot, { borderColor: "#0ABAB5" }]} />
              <Text style={styles.classDetailTime}>{enrollment ? formatScheduleRange(enrollment.class.start_time, enrollment.class.end_time) : "Time TBC"}</Text>
              <View style={styles.figmaDot} />
              <Text style={styles.classDetailTime}>{enrollment ? formatScheduleDate(enrollment.class.start_time) : "Date TBC"}</Text>
            </View>
            <View style={styles.classDetailProgramRow}>
              <Image source={{ uri: transaction.image }} style={styles.classDetailProgramImage} resizeMode="cover" />
              <View style={styles.classDetailProgramCopy}>
                <Text style={styles.classDetailProgramTitle}>{transaction.title}</Text>
                <Text style={styles.classDetailLesson}>{enrollment?.total_lessons ? `${enrollment.total_lessons} lessons` : "Lesson TBC"}</Text>
                <View style={styles.confirmedMetaRow}>
                  <Feather name="map-pin" size={16} color="#5E5E5E" />
                  <Text style={styles.confirmedMetaText}>{enrollment?.class.location || "Location TBC"}</Text>
                </View>
              </View>
            </View>
          </View>
          <View style={styles.completedStarsRow}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value} star rating`} onPress={() => setRating(value)}>
                <MaterialCommunityIcons name={value <= rating ? "star" : "star-outline"} size={35} color="#222222" />
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.completedReviewInput}
            placeholder={"(optional)"}
            placeholderTextColor="#B0B0B0"
            value={review}
            onChangeText={setReview}
            multiline
          />
          <Pressable
            accessibilityRole="button"
            style={styles.classDetailVerificationButton}
            disabled={submitting || submitted || !enrollment || rating < 1}
            onPress={async () => {
              if (!enrollment || rating < 1) return
              setSubmitting(true)
              try {
                await apiRequest("/student/reviews", { token, method: "POST", body: { enrollment_id: Number(enrollment.id), rating, body: review } })
                setSubmitted(true)
                Alert.alert("Thank you", "Your review has been saved.")
              } catch (e) {
                Alert.alert("Review", errorMessage(e))
              } finally {
                setSubmitting(false)
              }
            }}
          >
            <Text style={styles.classDetailVerificationText}>{submitted ? "Submitted" : submitting ? "Saving…" : "Rate"}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

function ScheduleClassDetailScreen({
  navigation,
  route,
  flowAppState,
}: {
  navigation: any
  route: { params: ScheduleClassDetailRouteParams }
  flowAppState: FlowAppState
}) {
  const { title, time, date, lesson, image, color, child, location, coach, afterAttendance } = route.params
  const centre = flowAppState.centres.find((item) => item.id === flowAppState.selectedCentreId) || null
  const bookingChild = flowAppState.students.find((item) => item.name === child) || selectedStudentOf(flowAppState)
  const [rateScore, setRateScore] = useState(0)
  const [rateNote, setRateNote] = useState("")

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Class Detail" />
      <ScrollView style={styles.page} contentContainerStyle={styles.classDetailContent} showsVerticalScrollIndicator={false}>
        <View style={styles.classDetailProgramCard}>
          <View style={styles.scheduleCardTimeRow}>
            <View style={[styles.scheduleCardDot, { borderColor: color }]} />
            <Text style={styles.classDetailTime}>{time}</Text>
            <View style={styles.figmaDot} />
            <Text style={styles.classDetailTime}>{date}</Text>
          </View>
          <View style={styles.classDetailProgramRow}>
            <Image source={{ uri: image }} style={styles.classDetailProgramImage} resizeMode="cover" />
            <View style={styles.classDetailProgramCopy}>
              <Text style={styles.classDetailProgramTitle}>{title}</Text>
              <Text style={styles.classDetailLesson}>{lesson}</Text>
              <View style={styles.confirmedMetaRow}>
                <Feather name="map-pin" size={14} color="#777777" />
                <Text style={styles.confirmedMetaText}>{location || "Location TBC"}</Text>
              </View>
            </View>
          </View>
        </View>

        {afterAttendance ? (
          <View style={styles.classDetailVerification}>
            <Text style={styles.classDetailVerificationHintStrong}>Rate this program</Text>
            <Text style={styles.classDetailVerificationHint}>Share your feedback to help us improve future lessons</Text>
            <View style={styles.completedStarsRow}>
              {[1, 2, 3, 4, 5].map((value) => (
                <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value} star rating`} onPress={() => setRateScore(value)}>
                  <MaterialCommunityIcons name={value <= rateScore ? "star" : "star-outline"} size={35} color="#222222" />
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.completedReviewInput}
              placeholder={"(optional)"}
              placeholderTextColor="#B0B0B0"
              value={rateNote}
              onChangeText={setRateNote}
              multiline
            />
            <Pressable
              accessibilityRole="button"
              style={styles.classDetailVerificationButton}
              onPress={() => navigation.navigate("CompletedClassDetailApp", { transactionId: "", enrollmentId: route.params.enrollmentId })}
            >
              <Text style={styles.classDetailVerificationText}>Rate</Text>
            </Pressable>
          </View>
        ) : (
        <View style={styles.classDetailVerification}>
          <Text style={styles.classDetailVerificationHint}>
            <Text style={styles.classDetailVerificationHintStrong}>Share this code or QR</Text>
            {" with your child to check in"}
          </Text>
          <Pressable
            accessibilityRole="button"
            style={styles.classDetailVerificationButton}
            onPress={() => navigation.navigate("VerificationCodeApp", route.params)}
          >
            <Text style={styles.classDetailVerificationText}>Verification code</Text>
          </Pressable>
        </View>
        )}

        <View style={styles.reservationDivider} />

        <View style={styles.classDetailSection}>
          <Text style={styles.classDetailSectionTitle}>Hosted by</Text>
          <View style={styles.classDetailPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.classDetailAvatar} resizeMode="cover" />
            <Text style={styles.classDetailPersonNameFill}>{centre?.detailName || centre?.name || "Centre"}</Text>
            {centre && centre.rating > 0 ? (
              <View style={styles.confirmedRating}>
                <MaterialCommunityIcons name="star" size={16} color="#222222" />
                <Text style={styles.confirmedRatingText}>{centre.rating.toFixed(2)}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.classDetailPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.classDetailAvatar} resizeMode="cover" />
            <View style={styles.classDetailPersonCopy}>
              <Text style={styles.classDetailPersonName}>{coach || "Coach TBC"}</Text>
              <Text style={styles.classDetailPersonRole}>Program Coach</Text>
            </View>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.classDetailSection}>
          <Text style={styles.classDetailSectionTitle}>Booking for</Text>
          <View style={styles.classDetailPersonRow}>
            <Image source={{ uri: bookingChild.image }} style={styles.classDetailAvatar} resizeMode="cover" />
            <Text style={styles.classDetailPersonNameFill}>{child}</Text>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <Text style={styles.classDetailFinePrint}>
          <ZCareWord style={styles.reservationFineBrand} />
          {" "}helps protect your ClassZ booking by supporting class records, photos, coach feedback, and service-related issues under platform policy.{" "}
          <Text style={styles.reservationLearnMore}>Learn More</Text>
        </Text>

        <View style={styles.reservationDivider} />

        <Text style={styles.classDetailFinePrint}>
          You agreed to our <Text style={styles.reservationLink}>Cancellation Policy</Text>,{" "}
          <Text style={styles.reservationLink}>Refund Policy</Text> and{" "}
          <Text style={styles.reservationLink}>Terms and Conditions</Text>. Confirmed bookings are non-refundable, including sickness or absence. Direct centre arrangements may not be covered by <ZCareWord /> or ClassZ Passport.
        </Text>
      </ScrollView>

      <View style={styles.classDetailBottomNav}>
        {([
          ["Home", "Home"],
          ["Search", "Search"],
          ["Schedule", "Schedule"],
          ["Analytics", "Analytics"],
        ] as const).map(([screen, key]) => (
          <Pressable key={screen} style={styles.favouriteBottomNavItem} onPress={() => navigation.navigate("AppTabs", { screen })}>
            <Image
              source={NAV_ICONS[key]}
              style={[styles.realTabIcon, { tintColor: screen === "Analytics" ? "#3BC8C4" : "#7A7A7A" }]}
            />
          </Pressable>
        ))}
        <Pressable style={styles.favouriteBottomNavItem} onPress={() => navigation.navigate("AppTabs", { screen: "Profile" })}>
          <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.profileTabAvatar} resizeMode="cover" />
          </Pressable>
        </View>
    </SafeAreaView>
  )
}

function VerificationCodeScreen({
  navigation,
  route,
  token,
}: {
  token: string
  navigation: any
  route: { params: ScheduleClassDetailRouteParams }
}) {
  const params = route.params
  const [code,setCode]=useState<{code?:string;expires_at?:string;qr_payload?:string;checked_in?:boolean}|null>(null)
  const [problem,setProblem]=useState("")
  const issueCode=async()=>{
    if(!params.enrollmentId){setProblem("A confirmed enrollment is required before check-in.");return}
    try{const r=await apiRequest<{data:NonNullable<typeof code>}>("/student/attendance-code",{token,method:"POST",body:{enrollment_id:Number(params.enrollmentId)}});setCode(r.data);setProblem("")}catch(e){setProblem(errorMessage(e))}
  }
  useEffect(()=>{void issueCode();if(!params.enrollmentId)return;const timer=setInterval(async()=>{try{const r=await apiRequest<{data:{checked_in:boolean}}>(`/student/attendance/${params.enrollmentId}`,{token});if(r.data.checked_in){clearInterval(timer);navigation.replace("AttendanceConfirmedApp",params)}}catch{}},4000);return()=>clearInterval(timer)},[params.enrollmentId,token])

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Verification Code" />
      <ScrollView style={styles.page} contentContainerStyle={styles.verificationContent} showsVerticalScrollIndicator={false}>
        <View style={styles.verificationProgramCard}>
          <View style={styles.scheduleCardTimeRow}>
            <View style={[styles.scheduleCardDot, { borderColor: params.color }]} />
            <Text style={styles.classDetailTime}>{params.time} · {params.date}</Text>
          </View>
          <View style={styles.classDetailProgramRow}>
            <Image source={{ uri: params.image }} style={styles.verificationProgramImage} resizeMode="cover" />
            <View style={styles.classDetailProgramCopy}>
              <Text style={styles.classDetailProgramTitle}>{params.title}</Text>
              <Text style={styles.classDetailLesson}>{params.lesson}</Text>
              <View style={styles.confirmedMetaRow}>
                <Feather name="globe" size={13} color="#777777" />
                <Text style={styles.confirmedMetaText}>Language TBC</Text>
              </View>
              <View style={styles.confirmedMetaRow}>
                <Feather name="map-pin" size={13} color="#777777" />
                <Text style={styles.confirmedMetaText}>Location TBC</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.verificationReady}>
          <Text style={styles.verificationReadyTitle}>Ready for class?</Text>
          <Text style={styles.verificationReadyText}>Have your code or QR code ready for the coach</Text>
        </View>

        <View style={styles.reservationDivider} />

        <Text style={styles.verificationSectionTitle}>Class code</Text>
        {code?.code?<><View style={styles.verificationCodeRow}>{code.code.split("").map((digit,i)=><View key={i} style={styles.verificationCodeBox}><Text style={styles.verificationCodeDigit}>{digit}</Text></View>)}</View><Text style={styles.verificationReadyText}>Expires at {new Date(code.expires_at!).toLocaleTimeString()}</Text></>:<Text accessibilityRole="alert" style={styles.programListEmpty}>{problem||"Loading your class code…"}</Text>}
        <Pressable accessibilityRole="button" onPress={issueCode}><Text style={styles.reservationLink}>Refresh code</Text></Pressable>

        <View style={styles.reservationDivider} />

        <Text style={styles.verificationSectionTitle}>QR code</Text>
        {code?.qr_payload?<View style={{alignSelf:"center",padding:12}}><QRCode value={code.qr_payload} size={170}/></View>:null}

        <View style={styles.reservationDivider} />

        <Text style={styles.classDetailFinePrint}>
          <ZCareWord style={styles.reservationFineBrand} />
          {" "}helps protect your ClassZ booking by supporting class records, photos, coach feedback, and service-related issues under platform policy.{" "}
          <Text style={styles.reservationLearnMore}>Learn More</Text>
        </Text>

        <View style={styles.reservationDivider} />

        <Text style={styles.classDetailFinePrint}>
          You agreed to our <Text style={styles.reservationLink}>Cancellation Policy</Text>,{" "}
          <Text style={styles.reservationLink}>Refund Policy</Text> and{" "}
          <Text style={styles.reservationLink}>Terms and Conditions</Text>. Confirmed bookings are non-refundable, including sickness or absence.
        </Text>
      </ScrollView>

      <View style={styles.classDetailBottomNav}>
        {(["Home", "Search", "Schedule", "Analytics"] as const).map((screen) => (
          <Pressable key={screen} style={styles.favouriteBottomNavItem} onPress={() => navigation.navigate("AppTabs", { screen })}>
            <Image
              source={NAV_ICONS[screen]}
              style={[styles.realTabIcon, { tintColor: screen === "Analytics" ? "#3BC8C4" : "#7A7A7A" }]}
            />
          </Pressable>
        ))}
        <Pressable style={styles.favouriteBottomNavItem} onPress={() => navigation.navigate("AppTabs", { screen: "Profile" })}>
          <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.profileTabAvatar} resizeMode="cover" />
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

function AttendanceConfirmedScreen({
  navigation,
  route,
  flowAppState,
}: {
  navigation: any
  route: { params: ScheduleClassDetailRouteParams }
  flowAppState: FlowAppState
}) {
  const params = route.params
  const centre = flowAppState.centres.find((item) => item.id === flowAppState.selectedCentreId) || null
  const bookingChild = flowAppState.students.find((item) => item.name === params.child) || selectedStudentOf(flowAppState)

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.attendanceContent}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        contentInsetAdjustmentBehavior="automatic"
      >
        <Pressable
          accessibilityLabel="Close attendance confirmation"
          hitSlop={10}
          style={styles.confirmedCloseButton}
          onPress={() => navigation.navigate("AppTabs", { screen: "Schedule" })}
        >
          <Feather name="x" size={18} color="#8A8A8A" />
        </Pressable>

        <View style={styles.confirmedDivider} />

        <Text style={styles.attendanceTitle}>Attendance has been confirmed successfully!</Text>

        <View style={styles.verificationProgramCard}>
          <View style={styles.scheduleCardTimeRow}>
            <View style={[styles.scheduleCardDot, { borderColor: params.color }]} />
            <Text style={styles.classDetailTime}>{params.time} · {params.date}</Text>
          </View>
          <View style={styles.classDetailProgramRow}>
            <Image source={{ uri: params.image }} style={styles.attendanceProgramImage} resizeMode="cover" />
            <View style={styles.classDetailProgramCopy}>
              <Text style={styles.classDetailProgramTitle}>{params.title}</Text>
              <Text style={styles.classDetailLesson}>{params.lesson}</Text>
              <View style={styles.confirmedMetaRow}>
                <Feather name="globe" size={13} color="#777777" />
                <Text style={styles.confirmedMetaText}>Language TBC</Text>
              </View>
              <View style={styles.confirmedMetaRow}>
                <Feather name="map-pin" size={13} color="#777777" />
                <Text style={styles.confirmedMetaText}>{params.location || "Location TBC"}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.classDetailSection}>
          <Text style={styles.classDetailSectionTitle}>Hosted by</Text>
          <View style={styles.classDetailPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.classDetailAvatar} resizeMode="cover" />
            <Text style={styles.classDetailPersonNameFill}>{centre?.detailName || centre?.name || "Centre"}</Text>
            {centre && centre.rating > 0 ? (
              <View style={styles.confirmedRating}>
                <MaterialCommunityIcons name="star" size={16} color="#222222" />
                <Text style={styles.confirmedRatingText}>{centre.rating.toFixed(2)}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.classDetailPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.classDetailAvatar} resizeMode="cover" />
            <View style={styles.classDetailPersonCopy}>
              <Text style={styles.classDetailPersonName}>{params.coach || "Coach TBC"}</Text>
              <Text style={styles.classDetailPersonRole}>Program Coach</Text>
            </View>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.classDetailSection}>
          <Text style={styles.classDetailSectionTitle}>Booking for</Text>
          <View style={styles.classDetailPersonRow}>
            <Image source={{ uri: bookingChild.image }} style={styles.classDetailAvatar} resizeMode="cover" />
            <Text style={styles.classDetailPersonNameFill}>{params.child}</Text>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.attendanceFooter}>
          <Text style={styles.attendanceFeedback}>Feedback arriving within 7 days</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.classDetailVerificationButton}
            onPress={() => navigation.navigate("AppTabs", { screen: "Profile" })}
          >
            <Text style={styles.classDetailVerificationText}>Go to ClassZ Passport</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const PASSPORT_CARD_ART = {
  companion: require("./assets/figma/analytics/passport-companion.png"),
  academic: require("./assets/figma/analytics/passport-academic.png"),
  activity: require("./assets/figma/analytics/passport-activity.png"),
} as const

function AnalyticsChildIdentity({ flowAppState, showLevel }: { flowAppState: FlowAppState; showLevel: boolean }) {
  const selectedStudent = selectedStudentOf(flowAppState)
  const child = selectedStudent
  return (
    <View style={styles.analyticsChildIdentity}>
      <Image source={{ uri: child.image }} style={styles.analyticsChildAvatar} resizeMode="cover" />
      <View style={styles.analyticsChildCopy}>
        <Text style={styles.analyticsChildName}>{selectedStudent.name || "Child"}</Text>
        <View style={styles.analyticsChildMetaRow}>
          <MaterialCommunityIcons name="gender-male" size={16} color="#5E5E5E" />
          <Text style={styles.analyticsChildMeta}>Age {child.age || "—"}</Text>
          {showLevel && child.level ? (
            <View style={styles.analyticsLevelBadge}>
              <Text style={styles.analyticsLevelText}>{child.level}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  )
}

function AnalyticsBottomNavigation({ navigation }: { navigation: any }) {
  return (
    <View style={styles.analyticsBottomNav}>
      {(["Home", "Search", "Schedule", "Analytics"] as const).map((screen) => (
        <Pressable
          key={screen}
          accessibilityRole="button"
          accessibilityLabel={`Open ${screen}`}
          style={styles.favouriteBottomNavItem}
          onPress={() => navigation.navigate("AppTabs", { screen })}
        >
          <Image
            source={NAV_ICONS[screen]}
            style={[styles.realTabIcon, { tintColor: screen === "Analytics" ? "#3BC8C4" : "#7A7A7A" }]}
          />
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open Profile"
        style={styles.favouriteBottomNavItem}
        onPress={() => navigation.navigate("AppTabs", { screen: "Profile" })}
      >
        <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.profileTabAvatar} resizeMode="cover" />
      </Pressable>
    </View>
  )
}

function AnalyticsTabScreen({
  navigation,
  flowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
}) {
  const selectedStudent = selectedStudentOf(flowAppState)
  const selectedChild = selectedStudent

  return (
    <SafeAreaView style={styles.analyticsScreen} edges={["top"]}>
      <ScrollView style={styles.page} contentContainerStyle={styles.analyticsPassportContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.analyticsWordmark}>
          <Text style={styles.analyticsWordmarkZ}>z</Text>passport
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch child"
          style={styles.analyticsPassportChild}
          onPress={() => navigation.navigate("SelectChildApp")}
        >
          <Image source={{ uri: selectedChild.image }} style={styles.analyticsPassportAvatar} resizeMode="cover" />
          <View style={styles.analyticsPassportNameRow}>
            <Text style={styles.analyticsPassportName}>{selectedStudent.name}</Text>
            <Feather name="chevron-down" size={16} color="#222222" />
          </View>
          <View style={styles.analyticsPassportMetaRow}>
            <MaterialCommunityIcons name="gender-male" size={14} color="#0ABAB5" />
            <Text style={styles.analyticsPassportMeta}>Age {selectedChild.age}</Text>
            <View style={styles.analyticsLevelBadge}>
              <Text style={styles.analyticsLevelText}>{selectedChild.level}</Text>
            </View>
          </View>
        </Pressable>

        <View style={styles.passportMenuPanel}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Learning Companion"
            style={styles.passportCompanionCard}
            onPress={() => navigation.navigate("CompanionApp")}
          >
            <Image source={PASSPORT_CARD_ART.companion} style={styles.passportCompanionArt} resizeMode="contain" />
            <Text style={styles.passportMenuCardTitle}>Learning Companion</Text>
          </Pressable>

          <View style={styles.passportDashboardRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Academic Dashboard"
              style={styles.passportDashboardCard}
              onPress={() => navigation.navigate("AcademicDashboardApp")}
            >
              <Image source={PASSPORT_CARD_ART.academic} style={styles.passportDashboardArt} resizeMode="contain" />
              <Text style={styles.passportMenuCardTitle}>Academic{"\n"}Dashboard</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Activity Dashboard"
              style={styles.passportDashboardCard}
              onPress={() => navigation.navigate("ActivityDashboardApp")}
            >
              <Image source={PASSPORT_CARD_ART.activity} style={styles.passportDashboardArt} resizeMode="contain" />
              <Text style={styles.passportMenuCardTitle}>Activity{"\n"}Dashboard</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

type AnalyticsDashboardMode = "academic" | "activity"

const DASHBOARD_ART = {
  academic: {
    hero: require("./assets/figma/analytics/academic-apple.png"),
    recordIcon: require("./assets/figma/analytics/academic-folder-icon.png"),
    programIcon: require("./assets/figma/analytics/academic-planner-icon.png"),
    records: require("./assets/figma/analytics/academic-records.png"),
    action: require("./assets/figma/analytics/academic-work-samples.png"),
  },
  activity: {
    hero: require("./assets/figma/analytics/activity-trophy.png"),
    recordIcon: require("./assets/figma/analytics/academic-folder-icon.png"),
    programIcon: require("./assets/figma/analytics/academic-planner-icon.png"),
    records: require("./assets/figma/analytics/activity-records.png"),
    action: require("./assets/figma/analytics/activity-moments.png"),
  },
} as const

const DASHBOARD_COPY = {
  academic: {
    title: "Academic Dashboard",
    badge: "Early observations",
    badgeStyle: "teal" as const,
    recordLabel: "Total academic record",
    programLabel: "Total academic program",
    recordTitle: "Academic Record",
    actionTitle: "Work Samples",
  },
  activity: {
    title: "Activity Dashboard",
    badge: "Consistent pattern",
    badgeStyle: "amber" as const,
    recordLabel: "Total activity record",
    programLabel: "Total activity program",
    recordTitle: "Activity Record",
    actionTitle: "Moments",
  },
} as const

function AnalyticsDashboardScreen({
  navigation,
  flowAppState,
  mode,
}: {
  navigation: any
  flowAppState: FlowAppState
  mode: AnalyticsDashboardMode
}) {
  const isAcademic = mode === "academic"
  const art = DASHBOARD_ART[mode]
  const copy = DASHBOARD_COPY[mode]
  const { learning } = useAccountData()
  const lessons = (learning?.lessons || []).filter((lesson) => !lesson.kind || lesson.kind === mode)
  const recordCount = lessons.reduce((sum, lesson) => sum + (lesson.record_count || 0), 0)

  return (
    <SafeAreaView style={styles.analyticsScreen} edges={["top", "bottom"]}>
      <View style={styles.analyticsDashboardHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" style={styles.analyticsDashboardBack} onPress={() => navigation.goBack()}>
          <Feather name="chevron-left" size={22} color="#858585" />
        </Pressable>
        <Text style={styles.analyticsDashboardHeaderTitle}>{copy.title}</Text>
        <View style={styles.analyticsDashboardHeaderSpacer} />
      </View>

      <ScrollView style={styles.page} contentContainerStyle={styles.analyticsDashboardContent} showsVerticalScrollIndicator={false}>
        <AnalyticsChildIdentity flowAppState={flowAppState} showLevel />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isAcademic ? "Overall Learning Picture" : "Activity Snapshot"}
          style={styles.dashboardPictureCard}
          onPress={() => {
            navigation.navigate("ActivityLearningPictureApp",{kind:mode})
          }}
        >
          <Image source={art.hero} style={styles.dashboardPictureBackdrop} resizeMode="cover" />
          <View style={styles.dashboardPictureHeader}>
            <Text style={styles.dashboardPictureTitle}>{isAcademic ? "Overall Learning Picture" : "Activity Snapshot"}</Text>
            {recordCount > 0 ? (
              <View style={styles.dashboardPatternBadge}>
                <Text style={styles.dashboardPatternText}>
                  {recordCount >= 6 ? "Consistent pattern" : recordCount >= 3 ? "Emerging companion" : "More observations needed"}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.dashboardPictureText}>
            {lessons.length > 0
              ? `${recordCount} published ${mode} record${recordCount === 1 ? "" : "s"}.`
              : "Nothing has been published for this child yet."}
          </Text>
        </Pressable>

        <View style={styles.analyticsMetricRow}>
          <View style={styles.dashboardMetricCard}>
            <Feather name="folder" size={16} color="#FFFFFF" />
            <Text style={styles.dashboardMetricLabel}>{copy.recordLabel}</Text>
            <Text style={styles.dashboardMetricValue}>{recordCount}</Text>
          </View>
          <View style={styles.dashboardMetricCard}>
            <Feather name="folder" size={16} color="#FFFFFF" />
            <Text style={styles.dashboardMetricLabel}>{copy.programLabel}</Text>
            <Text style={styles.dashboardMetricValue}>{lessons.length}</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.recordTitle}
          style={styles.dashboardRecordCard}
          onPress={() => navigation.navigate(isAcademic ? "AcademicRecordApp" : "ActivityRecordApp")}
        >
          <Image source={art.records} style={styles.dashboardBannerImage} resizeMode="cover" />
          <Text style={styles.dashboardBannerTitle}>{copy.recordTitle}</Text>
          <View style={styles.dashboardRecordRows}>
            {lessons.length === 0 ? (
              <Text style={styles.dashboardBannerEmpty}>No records yet.</Text>
            ) : lessons.slice(0, 3).map((row) => (
              <View key={row.id} style={styles.dashboardRecordRow}>
                <Text style={styles.dashboardRecordName} numberOfLines={1}>{row.title}</Text>
                <Text style={styles.dashboardRecordDate}>{row.latest_at ? `Updated ${formatScheduleDate(row.latest_at)}` : ""}</Text>
              </View>
            ))}
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.actionTitle}
          style={styles.dashboardActionCard}
          onPress={() => navigation.navigate(isAcademic ? "WorkSamplesApp" : "MomentsApp")}
        >
          <Image source={art.action} style={styles.dashboardBannerImage} resizeMode="cover" />
          <Text style={styles.dashboardActionTitle}>{copy.actionTitle}</Text>
        </Pressable>
      </ScrollView>

      <AnalyticsBottomNavigation navigation={navigation} />
    </SafeAreaView>
  )
}

function ActivityLearningPictureScreen({ navigation, route, flowAppState }: { navigation: any; route?:{params?:{kind?:"academic"|"activity"}}; flowAppState: FlowAppState }) {
  const { learning } = useAccountData()
  const selectedStudent = selectedStudentOf(flowAppState)
  const firstName = selectedStudent.name.split(" ")[0] || "Your child"
  const summary = learning?.companion?.primary_companion
    ? `${firstName}'s learning companion is ${learning.companion.primary_companion}.`
    : "An overall learning picture will appear after your centre adds learning records."
  const insightSections = [
    ...(learning?.differences || []).filter(item=>!route?.params?.kind||!item.kind||item.kind===route.params.kind).map((item) => ({
      title: item.program,
      body: [...(item.repeated_strength || []), ...(item.repeated_support || [])].join("\n") || "No repeated pattern published yet.",
    })),
    ...(learning?.help || []).map((item) => ({ title: "What seems to help", body: item })),
  ]

  return (
    <SafeAreaView style={styles.analyticsScreen} edges={["top", "bottom"]}>
      <View style={styles.analyticsDashboardHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" style={styles.analyticsDashboardBack} onPress={() => navigation.goBack()}>
          <Feather name="chevron-left" size={22} color="#858585" />
        </Pressable>
        <Text style={styles.analyticsDashboardHeaderTitle}>{route?.params?.kind==="academic"?"Academic Dashboard":"Activity Dashboard"}</Text>
        <View style={styles.analyticsDashboardHeaderSpacer} />
      </View>
      <ScrollView style={styles.page} contentContainerStyle={styles.analyticsDashboardContent} showsVerticalScrollIndicator={false}>
        <AnalyticsChildIdentity flowAppState={flowAppState} showLevel />
        <View style={styles.dashboardPictureCard}>
          <Image source={DASHBOARD_ART.activity.hero} style={styles.dashboardPictureBackdrop} resizeMode="cover" />
          <View style={styles.dashboardPictureHeader}>
            <Text style={styles.dashboardPictureTitle}>Overall Learning Picture</Text>
            {learning?.companion?.primary_companion ? (
              <View style={styles.dashboardPatternBadge}>
                <Text style={styles.dashboardPatternText}>{learning.companion.primary_companion}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.dashboardPictureText}>{insightSections.length === 0 ? "Nothing has been published for this child yet." : summary}</Text>
        </View>
        {insightSections.length === 0 ? (
          <Text style={styles.programListEmpty}>No cross-program insights yet.</Text>
        ) : insightSections.map((section) => (
          <View key={section.title + section.body} style={styles.activityInsightCard}>
            <Text style={styles.activityInsightTitle}>{section.title}</Text>
            <Text style={styles.activityInsightItemBody}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
      <AnalyticsBottomNavigation navigation={navigation} />
    </SafeAreaView>
  )
}

function ProfileScreen({
  navigation,
  session,
  onSignOut,
  flowAppState,
}: {
  navigation: any
  session: Session
  onSignOut: () => Promise<void>
  flowAppState: FlowAppState
}) {
  const { account, enrollments, trials } = useAccountData()
  const profileName = account?.name || account?.full_name || session.user.name
  const childrenCount = flowAppState.students.length
  const bookingsCount = enrollments.length + trials.length

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top"]}>
      <ScrollView style={styles.page} contentContainerStyle={styles.profileContent} showsVerticalScrollIndicator={false}>
        <View style={styles.profileTitleRow}>
          <Text style={styles.profilePageTitle}>Profile</Text>
          <View style={styles.profileTitleActions}>
            <Pressable accessibilityLabel="Notifications" style={styles.profileRoundAction} onPress={() => navigation.navigate("NotificationApp")}>
              <Feather name="bell" size={16} color="#7A7A7A" />
            </Pressable>
            <Pressable accessibilityLabel="Inbox" style={styles.profileRoundAction} onPress={() => navigation.navigate("InboxApp")}>
              <Feather name="message-square" size={16} color="#7A7A7A" />
            </Pressable>
            </View>
          </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open personal setting"
          style={styles.profileSummaryCard}
          onPress={() => navigation.navigate("PersonalSettingApp")}
        >
          <View style={styles.profileIdentity}>
            <View>
              <Image source={{ uri: accountAvatarUrl(account) }} style={styles.profileMainAvatar} resizeMode="cover" />
              <View style={styles.profileAvatarEdit}>
                <MaterialCommunityIcons name="lead-pencil" size={15} color="#FFFFFF" />
                <View style={styles.profileAvatarEditLine} />
        </View>
        </View>
            <Text style={styles.profileMainName}>{profileName}</Text>
            <Text style={styles.profileLocation}>Hong Kong</Text>
          </View>
          <View style={styles.profileStats}>
            <View style={styles.profileStat}>
              <Text style={styles.profileStatValue}>{childrenCount}</Text>
              <Text style={styles.profileStatLabel}>Children</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={styles.profileStat}>
              <Text style={styles.profileStatValue}>{bookingsCount}</Text>
              <Text style={styles.profileStatLabel}>Bookings</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={styles.profileStat}>
              <Text style={styles.profileStatValue}>—</Text>
              <Text style={styles.profileStatLabel}>Years on ClassZ</Text>
            </View>
          </View>
          </Pressable>

        <View style={styles.profileFeatureRow}>
          <Pressable style={styles.profileFeatureCard} onPress={() => navigation.navigate("ChildProfileApp")}>
            <View style={styles.profileFeatureIcon}>
              <Image source={PROFILE_FEATURE_ICONS.childProfile} style={styles.profileFeatureImage} resizeMode="contain" />
            </View>
            <Text style={styles.profileFeatureTitle}>Child profile</Text>
          </Pressable>
          <Pressable style={styles.profileFeatureCard} onPress={() => navigation.navigate("FavouriteApp")}>
            <View style={styles.profileFeatureIcon}>
              <Image source={PROFILE_FEATURE_ICONS.favourite} style={styles.profileFeatureImage} resizeMode="contain" />
        </View>
            <Text style={styles.profileFeatureTitle}>Favourite</Text>
        </Pressable>
        </View>

        <Text style={styles.profileSettingsTitle}>Personal setting</Text>
        <View style={styles.profileSettingsList}>
          <Pressable style={styles.profileSettingRow} onPress={() => navigation.navigate("LanguageApp")}>
            <View style={styles.profileSettingLabelRow}>
              <View style={styles.profileSettingIconWell}><Feather name="globe" size={16} color="#222222" /></View>
              <Text style={styles.profileSettingLabel}>Language</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#222222" />
          </Pressable>
          <Pressable style={styles.profileSettingRow} onPress={() => navigation.navigate("ChangePasswordApp")}>
            <View style={styles.profileSettingLabelRow}>
              <View style={styles.profileSettingIconWell}><Feather name="lock" size={16} color="#222222" /></View>
              <Text style={styles.profileSettingLabel}>Change password</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#222222" />
          </Pressable>
          <Pressable style={styles.profileSettingRow} onPress={() => navigation.navigate("EnrollmentTermsApp")}>
            <View style={styles.profileSettingLabelRow}>
              <View style={styles.profileSettingIconWell}><Feather name="file-text" size={16} color="#222222" /></View>
              <Text style={styles.profileSettingLabel}>Terms &amp; Conditions</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#222222" />
          </Pressable>
          <Pressable style={styles.profileSettingRow} onPress={() => navigation.navigate("ContactUsApp")}>
            <View style={styles.profileSettingLabelRow}>
              <View style={styles.profileSettingIconWell}><Feather name="help-circle" size={16} color="#222222" /></View>
              <Text style={styles.profileSettingLabel}>Help centre</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#222222" />
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" style={styles.profileDeleteButton}>
          <Text style={styles.profileDeleteText}>Delete account</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.profileLogoutButton} onPress={onSignOut}>
          <Text style={styles.profileLogoutText}>Log Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

function ProfileFlowHeader({ navigation, title }: { navigation: any; title: string }) {
  return (
    <View style={styles.profileFlowHeader}>
      <Pressable accessibilityLabel="Back" hitSlop={10} style={styles.programListBackButton} onPress={() => navigation.goBack()}>
        <Feather name="arrow-left" size={19} color="#777777" />
      </Pressable>
      <Text style={styles.profileFlowHeaderTitle}>{title}</Text>
      <View style={styles.programListHeaderSpacer} />
    </View>
  )
}

function PersonalSettingScreen({
  navigation,
  session,
  onSessionChange,
}: {
  navigation: any
  session: Session
  onSessionChange: (next: Session) => Promise<void>
}) {
  const { account, refresh } = useAccountData()
  const [fullName, setFullName] = useState(account?.name || account?.full_name || session.user.name)
  const [email, setEmail] = useState(account?.email || session.user.email)
  const [phone, setPhone] = useState(account?.mobile || "")
  const [saving, setSaving] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)

  useEffect(() => {
    if (account?.name || account?.full_name) setFullName(account.name || account.full_name || "")
    if (account?.email) setEmail(account.email)
    if (account?.mobile) setPhone(account.mobile)
  }, [account])

  async function save() {
    const name = fullName.trim()
    if (!name) {
      Alert.alert("Full name is required")
      return
    }
    setSaving(true)
    try {
      await apiRequest("/student/account", {
        token: session.token,
        method: "PATCH",
        body: { name, full_name: name, ...(phone.trim() ? { mobile: phone } : {}) },
      })
      await onSessionChange({ ...session, user: { ...session.user, name } })
      await refresh()
      Alert.alert("Saved", "Your personal settings have been updated.")
      navigation.goBack()
    } catch (err) {
      Alert.alert("Save failed", errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Personal Setting" />
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.page}
          contentContainerStyle={styles.personalSettingContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            style={styles.personalAvatarWrap}
            disabled={photoBusy}
            onPress={async () => {
              try {
                const picked = await pickProfileImage()
                if (!picked) return
                setPhotoBusy(true)
                setPhotoPreview(picked.preview)
                await apiRequest("/student/me/photo", {
                  token: session.token,
                  method: "POST",
                  body: { image: picked.dataUrl },
                })
                await refresh()
              } catch (err) {
                setPhotoPreview(null)
                Alert.alert("Photo failed", errorMessage(err))
              } finally {
                setPhotoBusy(false)
              }
            }}
          >
            <Image
              source={{ uri: photoPreview || accountAvatarUrl(account) }}
              style={styles.personalAvatar}
              resizeMode="cover"
            />
            <View style={styles.profileAvatarEdit}>
              {photoBusy ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Feather name="camera" size={12} color="#FFFFFF" />}
            </View>
          </Pressable>

          <View style={styles.personalField}>
            <Text style={styles.personalFieldLabel}>Full name</Text>
            <TextInput
              style={styles.personalFieldInput}
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
            />
          </View>
          <View style={styles.personalField}>
            <Text style={styles.personalFieldLabel}>Email address</Text>
            <View style={styles.personalVerifiedRow}>
              <TextInput
                style={styles.personalVerifiedInput}
                value={email}
                editable={false}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <Text style={styles.personalVerifyLink}>Verified</Text>
            </View>
          </View>
          <View style={styles.personalPhoneField}>
            <Pressable style={styles.personalCountryField}>
              <Text style={styles.personalFieldLabel}>Country</Text>
              <View style={styles.personalCountryValueRow}>
                <Text style={styles.personalFieldValue}>+852</Text>
                <Feather name="chevron-down" size={18} color="#222222" />
              </View>
            </Pressable>
            <View style={styles.personalPhoneDivider} />
            <View style={styles.personalPhoneInputWrap}>
              <Text style={styles.personalFieldLabel}>Phone</Text>
              <TextInput style={styles.personalPhoneInput} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            </View>
            <Text style={styles.personalVerifyLink}>Verify</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            style={styles.profileFlowPrimaryButton}
            disabled={saving}
            onPress={save}
          >
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.profileFlowPrimaryText}>Save</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function ChangePasswordScreen({ navigation, session }: { navigation: any; session: Session }) {
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [saving, setSaving] = useState(false)
  const canSubmit = Boolean(currentPassword && newPassword && confirmPassword && newPassword === confirmPassword && !saving)

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Change Password" />
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.page}
          contentContainerStyle={styles.changePasswordContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TextInput
            style={styles.passwordField}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Current password"
            placeholderTextColor="#B5B5B5"
            secureTextEntry
          />
          <TextInput
            style={styles.passwordField}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="New password"
            placeholderTextColor="#B5B5B5"
            secureTextEntry
          />
          <TextInput
            style={styles.passwordField}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirm password"
            placeholderTextColor="#B5B5B5"
            secureTextEntry
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
            style={[styles.profileFlowPrimaryButton, !canSubmit ? styles.profileFlowPrimaryButtonDisabled : null]}
            disabled={!canSubmit}
            onPress={async () => {
              if (newPassword.length < 6) {
                Alert.alert("Password too short", "New password must be at least 6 characters.")
                return
              }
              if (newPassword !== confirmPassword) {
                Alert.alert("Passwords do not match")
                return
              }
              setSaving(true)
              try {
                await apiRequest("/user/change-password", {
                  token: session.token,
                  method: "POST",
                  body: { currentPassword, newPassword },
                })
                Alert.alert("Password updated", "Your password has been changed.")
                navigation.goBack()
              } catch (err) {
                Alert.alert("Update failed", errorMessage(err))
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.profileFlowPrimaryText}>Update password</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const ENROLLMENT_TERMS = [
  {
    title: "1. Definitions",
    body: 'A "Platform" refers to the ClassZ internet class reservation platform provided by the Company. A "User" refers to any individual who uses the Platform to search, book, or cancel interest classes. A "Provider" refers to each freelance coach or registered centre offering interest classes through the Platform.',
  },
  {
    title: "2. Platform Services",
    body: "The Platform provides Users with an online service to search, book, and cancel interest classes at locations of their choice. Users may choose between freelance coaches or registered centres as their preferred Providers.",
  },
  {
    title: "3. User Responsibility",
    body: "Users are responsible for their choice of Class and location. Users must exercise due diligence in selecting a safe and appropriate location. Users must ensure the safety and suitability of the location for themselves or their children.",
  },
  {
    title: "4. Provider Responsibility",
    body: "Providers are responsible for ensuring the safety and suitability of the location for conducting Classes. Providers must comply with all applicable laws, regulations, and guidelines. Providers are responsible for maintaining necessary permits, licences, or approvals required to conduct Classes at a specific location.",
  },
  {
    title: "5. Company’s Role",
    body: "The Company acts solely as an intermediary connecting Users with Providers through the Platform. The Company does not own, operate, or control the locations where Classes are conducted. The Company does not endorse, guarantee, or warrant the accuracy, quality, or effectiveness of the Classes or the performance of the Providers.",
  },
  {
    title: "6. Limitation of Liability",
    body: "To the maximum extent permitted by law, the Company shall not be liable for injury, damage, loss, or inconvenience arising from a Class, a Provider, or the selected location. Users and Providers agree to indemnify and hold the Company harmless from claims arising from their use of the Platform.",
  },
  {
    title: "7. Dispute Resolution",
    body: "Any dispute arising from a Class should first be resolved through negotiation in good faith. If the dispute cannot be resolved, the parties agree to submit it to mediation or arbitration in Hong Kong.",
  },
  {
    title: "8. Modifications to the Agreement",
    body: "The Company reserves the right to modify or amend this Agreement at any time. Updated versions will be posted on the Platform. Continued use of the Platform after any modification constitutes acceptance of the modified terms.",
  },
  {
    title: "9. Governing Law",
    body: "This Agreement shall be governed by and construed in accordance with the laws of Hong Kong. By using the Platform, you acknowledge that you have read, understood, and agree to be bound by this Agreement.",
  },
] as const

function LanguageScreen({
  navigation,
  locale,
  onSelectLocale,
}: {
  navigation: any
  locale: AppLocale
  onSelectLocale: (locale: AppLocale) => Promise<void>
}) {
  const [selectedLocale, setSelectedLocale] = useState<AppLocale>(locale === "en" ? "en" : "zh-Hant")

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Language" />
      <View style={styles.languageContent}>
        <View style={styles.languageChooser}>
          <Text style={styles.languagePrompt}>Choose your{"\n"}preferred language!</Text>
          {([
            { value: "en" as const, flag: "🇬🇧", label: "English" },
            { value: "zh-Hant" as const, flag: "🇭🇰", label: "繁體中文" },
          ]).map((option) => {
            const selected = selectedLocale === option.value
            return (
              <Pressable
                key={option.value}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                style={styles.languageOption}
                onPress={() => setSelectedLocale(option.value)}
              >
                <Text style={styles.languageFlag}>{option.flag}</Text>
                <Text style={styles.languageLabel}>{option.label}</Text>
                <Feather name={selected ? "check-square" : "square"} size={18} color={selected ? "#0ABAB5" : "#B8B8B8"} />
              </Pressable>
            )
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          style={styles.languageSaveButton}
          onPress={async () => {
            await onSelectLocale(selectedLocale)
            navigation.goBack()
          }}
        >
          <Text style={styles.profileFlowPrimaryText}>Save</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

function EnrollmentTermsScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="All Enrollment" />
      <ScrollView style={styles.page} contentContainerStyle={styles.enrollmentTermsContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.enrollmentTermsHeading}>TERMS AND CONDITIONS</Text>
        <Text style={styles.enrollmentTermsBody}>
          These Terms and Conditions ("Agreement") govern your use of the ClassZ interest class reservation platform ("Platform") provided by the Company. By accessing or using the Platform, you agree to be bound by this Agreement. If you do not agree with these terms, please refrain from using the Platform.
        </Text>
        {ENROLLMENT_TERMS.map((section) => (
          <View key={section.title} style={styles.enrollmentTermsSection}>
            <Text style={styles.enrollmentTermsSectionTitle}>{section.title}</Text>
            <Text style={styles.enrollmentTermsBody}>{section.body}</Text>
          </View>
        ))}
        <Text style={styles.enrollmentTermsBody}>
          ClassZ{"\n"}[Address]{"\n"}[City, State, ZIP]{"\n"}[Email Address]{"\n"}[Phone Number]{"\n"}[Website]
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

function ContactUsScreen({ navigation, session }: { navigation: any; session: Session }) {
  const { account } = useAccountData()
  const [fullName, setFullName] = useState(account?.name || account?.full_name || session.user.name)
  const [email, setEmail] = useState(account?.email || session.user.email)
  const [thoughts, setThoughts] = useState("")
  const [saving, setSaving] = useState(false)

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Contact Us" />
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.page}
          contentContainerStyle={styles.contactContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.contactIntro}>We are here to help you!</Text>
          <TextInput
            style={styles.contactInput}
            placeholder="Full name"
            placeholderTextColor="#B5B5B5"
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
          />
          <TextInput
            style={styles.contactInput}
            placeholder="Email address"
            placeholderTextColor="#B5B5B5"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.contactThoughtsInput}
            placeholder="Tell us your thoughts"
            placeholderTextColor="#B5B5B5"
            value={thoughts}
            onChangeText={setThoughts}
            multiline
            textAlignVertical="top"
          />
          <Pressable
            accessibilityRole="button"
            style={styles.contactSubmitButton}
            disabled={saving}
            onPress={async () => {
              if (!fullName.trim() || !thoughts.trim()) {
                Alert.alert("Please fill in your name and message.")
                return
              }
              setSaving(true)
              try {
                await apiRequest("/parent/contact-form", {
                  method: "POST",
                  body: { name: fullName.trim(), email: email.trim(), message: thoughts.trim(), category: "contact" },
                })
                navigation.navigate("ContactThanksApp")
              } catch (err) {
                Alert.alert("Submit failed", errorMessage(err))
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.profileFlowPrimaryText}>Submit</Text>}
          </Pressable>

          <View style={styles.contactDetails}>
            <View style={styles.contactDetailRow}>
              <View style={styles.contactDetailIcon}><Feather name="mail" size={14} color="#222222" /></View>
              <Text style={styles.contactDetailText}>medialcs.classz@gmail.com</Text>
            </View>
            <View style={styles.contactDetailRow}>
              <View style={styles.contactDetailIcon}><Feather name="phone" size={14} color="#222222" /></View>
              <Text style={styles.contactDetailText}>+852 1234 5678</Text>
            </View>
            <View style={styles.contactDetailRow}>
              <View style={styles.contactDetailIcon}><Feather name="clock" size={14} color="#222222" /></View>
              <Text style={styles.contactDetailText}>Mon–Sun  08:00–19:00</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function ContactThanksScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Contact Us" />
      <View style={styles.contactThanksContent}>
        <Text style={styles.contactThanksAccent}>We hear you!</Text>
        <Text style={styles.contactThanksTitle}>Thanks for reaching out!</Text>
        <Text style={styles.contactThanksText}>Please kindly check our response</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.contactThanksClose}
          onPress={() => navigation.navigate("AppTabs", { screen: "Profile" })}
        >
          <Feather name="chevron-left" size={14} color="#777777" />
          <Text style={styles.contactThanksCloseText}>Close</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

function ChildProfileScreen({
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Child Profile" />
      <ScrollView style={styles.page} contentContainerStyle={styles.childProfileContent} showsVerticalScrollIndicator={false}>
        {flowAppState.students.length === 0 ? (
          <Text style={styles.childProfilePrompt}>No child profiles yet. Add one to get started.</Text>
        ) : null}
        {flowAppState.students.map((child) => {
          const selected = child.id === flowAppState.selectedStudentId
          return (
            <Pressable
              key={child.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${child.name}'s profile`}
              accessibilityState={{ selected }}
              style={styles.childProfileCard}
              onPress={() => {
                setFlowAppState((prev) => ({ ...prev, selectedStudentId: child.id }))
                navigation.navigate("ChildDetailsApp", { childId: child.id })
              }}
            >
              <View style={styles.childProfileIdentity}>
                <Image source={{ uri: child.image }} style={styles.childProfileAvatar} resizeMode="cover" />
                <Text style={styles.childProfileName}>{child.name}</Text>
              </View>
              <View style={styles.childProfileStats}>
                <View style={[styles.childLevelBadge, child.level === "Beginner" ? styles.childLevelBeginner : styles.childLevelAchiever]}>
                  <Text style={[styles.childLevelText, child.level === "Beginner" ? styles.childLevelBeginnerText : styles.childLevelAchieverText]}>
                    {child.level}
                  </Text>
                </View>
                <Text style={styles.childProfileYearValue}>{child.years > 0 ? child.years : "—"}</Text>
                <Text style={styles.childProfileYearLabel}>Years on ClassZ</Text>
                <View style={styles.childCardDivider} />
                <View style={styles.childSchoolRow}>
                  <Text style={styles.childSchoolName}>
                    <Text style={styles.childSchoolMark}>z</Text>
                    school
                  </Text>
                  <Text style={[styles.childSchoolStatus, child.connected ? styles.childSchoolConnected : styles.childSchoolMuted]}>
                    {child.connected ? "connected" : "not connected"}
                  </Text>
                </View>
                <View style={styles.childCardDivider} />
                <View style={styles.childCardMetaRow}>
                  <View style={styles.childCardMeta}>
                    <MaterialCommunityIcons name="gender-male" size={13} color="#0ABAB5" />
                    <Text style={styles.childProfileMetaText}>Age {child.age}</Text>
                  </View>
                  <View style={styles.childCardMeta}>
                    <MaterialCommunityIcons name="check-circle-outline" size={13} color="#8A8A8A" />
                    <Text style={styles.childProfileMetaText}>SEN</Text>
                  </View>
                </View>
              </View>
            </Pressable>
          )
        })}

        <Text style={styles.childProfilePrompt}>Got more child’s schedule to handle?</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.profileFlowPrimaryButton}
          onPress={() => navigation.navigate("AddChildProfileApp")}
        >
          <Text style={styles.profileFlowPrimaryText}>Add child profile</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

function ChildDetailsScreen({
  navigation,
  route,
  session,
  flowAppState,
}: {
  navigation: any
  route: { params: { childId: string } }
  session: Session
  flowAppState: FlowAppState
}) {
  const { refresh } = useAccountData()
  const child = selectedStudentOf(flowAppState, route.params.childId)
  const [fullName, setFullName] = useState<string>(child.name)
  const [school, setSchool] = useState(child.school)
  const [senRequired, setSenRequired] = useState(child.sen)
  const [saving, setSaving] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [deleteWarningOpen, setDeleteWarningOpen] = useState(false)
  const [editingSchool, setEditingSchool] = useState(false)

  useEffect(() => {
    setFullName(child.name)
    setSchool(child.school)
    setSenRequired(child.sen)
  }, [child.id, child.name, child.school, child.sen])

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Child Details" />
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.page}
          contentContainerStyle={styles.childDetailsContent}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change child photo"
            style={styles.childDetailsAvatarWrap}
            disabled={photoBusy}
            onPress={async () => {
              try {
                const picked = await pickProfileImage()
                if (!picked || !child.id) return
                setPhotoBusy(true)
                await apiRequest("/student/me/photo", {
                  token: session.token,
                  method: "POST",
                  body: { profile_id: Number(child.id), image: picked.dataUrl },
                })
                await refresh()
              } catch (err) {
                Alert.alert("Photo failed", errorMessage(err))
              } finally {
                setPhotoBusy(false)
              }
            }}
          >
            <Image source={{ uri: child.image }} style={styles.childDetailsAvatar} resizeMode="cover" />
            <View style={styles.profileAvatarEdit}>
              {photoBusy ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Feather name="camera" size={12} color="#FFFFFF" />}
            </View>
          </Pressable>

          <View style={styles.personalField}>
            <Text style={styles.personalFieldLabel}>Full name</Text>
            <TextInput style={styles.personalFieldInput} value={fullName} onChangeText={setFullName} autoCapitalize="words" />
          </View>

          <View style={styles.childDetailsSchoolTitleRow}>
            <Text style={styles.childDetailsSchoolTitle}>
              <Text style={styles.childSchoolMark}>z.</Text>
              school
            </Text>
            <Text style={[styles.childDetailsConnected, school.trim() ? styles.childDetailsConnectedOn : null]}>{school.trim() ? "connected" : "not connected"}</Text>
          </View>
          <View style={styles.addChildSchoolRow}>
            <View style={styles.addChildSchoolLogo} />
            {school.trim() ? (
              <Text style={styles.addChildSchoolText}>{school.trim()}</Text>
            ) : (
              <Text style={styles.addChildSchoolText}>Not connected</Text>
            )}
            <Pressable accessibilityRole="button" onPress={() => setEditingSchool((value) => !value)}>
              <Text style={styles.childDetailsEdit}>{school.trim() ? "Edit" : "Connect"}</Text>
            </Pressable>
          </View>
          {editingSchool ? (
            <TextInput style={styles.personalFieldInput} value={school} onChangeText={setSchool} placeholder="School name" placeholderTextColor="#B0B0B0" />
          ) : null}

          <View style={styles.childDetailsDivider} />

          <Text style={styles.childDetailsSectionTitle}>Special Education Need (SEN)</Text>
          <View style={styles.childDetailsToggleRow}>
            <Text style={styles.childDetailsToggleLabel}>Required SEN assistance</Text>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: senRequired }}
              style={[styles.childDetailsToggle, senRequired ? styles.childDetailsToggleOn : null]}
              onPress={() => setSenRequired((value) => !value)}
            >
              <View style={[styles.childDetailsToggleThumb, senRequired ? styles.childDetailsToggleThumbOn : null]}>
                {senRequired ? <Feather name="check" size={12} color="#0ABAB5" /> : null}
              </View>
            </Pressable>
          </View>

          <View style={styles.childDetailsFooter}>
            <Pressable
              accessibilityRole="button"
              style={styles.childDetailsDeleteButton}
              onPress={() => setDeleteWarningOpen(true)}
            >
              <Text style={styles.childDetailsDelete}>Delete profile</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={styles.profileFlowPrimaryButton}
              disabled={saving || !child.id}
              onPress={async () => {
                const name = fullName.trim()
                if (!name) {
                  Alert.alert("Full name is required")
                  return
                }
                setSaving(true)
                try {
                  await apiRequest(`/student/profiles/${child.id}`, {
                    token: session.token,
                    method: "PATCH",
                    body: {
                      full_name: name,
                      school: school.trim(),
                      medical_notes: senRequired ? "SEN assistance required" : "",
                    },
                  })
                  await refresh()
                  Alert.alert("Saved", `${name}'s profile has been updated.`)
                  navigation.goBack()
                } catch (err) {
                  Alert.alert("Save failed", errorMessage(err))
                } finally {
                  setSaving(false)
                }
              }}
            >
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.profileFlowPrimaryText}>Save</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={deleteWarningOpen} transparent animationType="fade" onRequestClose={() => setDeleteWarningOpen(false)}>
        <View style={styles.childWarningRoot}>
          <Pressable style={styles.childWarningBackdrop} onPress={() => setDeleteWarningOpen(false)} />
          <View style={styles.childWarningCard}>
            <Image source={{ uri: child.image }} style={styles.childWarningAvatar} resizeMode="cover" />
            <Text style={styles.childWarningName}>{child.name}</Text>
            <Text style={styles.childWarningText}>
              <Text style={styles.childWarningTextBold}>Warning: </Text>
              Deleting this profile also deletes all associated feedback records.
            </Text>
            <View style={styles.childWarningActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete child profile"
                style={styles.childWarningDeleteButton}
                onPress={async () => {
                  try {
                    await apiRequest(`/student/profiles/${child.id}`, {
                      token: session.token,
                      method: "DELETE",
                    })
                    await refresh()
                    setDeleteWarningOpen(false)
                    navigation.goBack()
                  } catch (err) {
                    setDeleteWarningOpen(false)
                    Alert.alert("Delete failed", errorMessage(err))
                  }
                }}
              >
                <Text style={styles.childWarningDelete}>Delete</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel delete"
                style={styles.childWarningBack}
                onPress={() => setDeleteWarningOpen(false)}
              >
                <Text style={styles.childWarningBackText}>Go Back</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

function AddChildProfileScreen({ navigation, session }: { navigation: any; session: Session }) {
  const { refresh } = useAccountData()
  const [fullName, setFullName] = useState("")
  const [idCard, setIdCard] = useState("")
  const [birthday, setBirthday] = useState("")
  const [phone, setPhone] = useState("")
  const [senRequired, setSenRequired] = useState(false)
  const [saving, setSaving] = useState(false)
  const [photo, setPhoto] = useState<{ preview: string; dataUrl: string } | null>(null)

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Child Details" />
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.page}
          contentContainerStyle={styles.addChildContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add child photo"
            style={styles.addChildAvatar}
            onPress={async () => {
              try {
                const picked = await pickProfileImage()
                if (picked) setPhoto(picked)
              } catch (err) {
                Alert.alert("Photo failed", errorMessage(err))
              }
            }}
          >
            {photo ? (
              <Image source={{ uri: photo.preview }} style={styles.addChildAvatarImage} resizeMode="cover" />
            ) : (
              <Feather name="user" size={34} color="#B5B5B5" />
            )}
            <View style={styles.profileAvatarEdit}>
              <Feather name="camera" size={12} color="#FFFFFF" />
            </View>
          </Pressable>
          <TextInput style={styles.addChildField} value={fullName} onChangeText={setFullName} placeholder="Full name" placeholderTextColor="#B5B5B5" />
          <TextInput style={styles.addChildField} value={idCard} onChangeText={setIdCard} placeholder="ID card number" placeholderTextColor="#B5B5B5" autoCapitalize="characters" />
          <View style={styles.addChildBirthdayField}>
            <View style={styles.addChildBirthdayCopy}>
              <Text style={styles.addChildBirthdayLabel}>Birthday</Text>
              <TextInput
                style={styles.addChildBirthdayInput}
                value={birthday}
                onChangeText={setBirthday}
                placeholder="(dd/mm/yyyy)"
                placeholderTextColor="#B0B0B0"
                keyboardType="numbers-and-punctuation"
              />
            </View>
            <Feather name="calendar" size={22} color="#222222" />
          </View>
          <View style={styles.personalPhoneField}>
            <Pressable style={styles.personalCountryField}>
              <Text style={styles.personalFieldLabel}>Country</Text>
              <View style={styles.personalCountryValueRow}>
                <Text style={styles.personalFieldValue}>+852</Text>
                <Feather name="chevron-down" size={18} color="#222222" />
              </View>
            </Pressable>
            <View style={styles.personalPhoneDivider} />
            <View style={styles.addChildBirthdayCopy}>
              <Text style={styles.addChildBirthdayLabel}>Emergency contact</Text>
              <TextInput style={styles.addChildPhoneInput} value={phone} onChangeText={setPhone} placeholder="Phone number" placeholderTextColor="#B0B0B0" keyboardType="phone-pad" />
            </View>
          </View>

          <Text style={styles.childDetailsSchoolTitle}>
            <Text style={styles.childSchoolMark}>z</Text>
            school
          </Text>
          <View style={styles.addChildSchoolRow}>
            <View style={styles.addChildSchoolLogo} />
            <Text style={styles.addChildSchoolText}>Not connected</Text>
            <Text style={styles.childDetailsEdit}>Connect</Text>
          </View>

          <Text style={styles.childDetailsSectionTitle}>Special Education Need (SEN)</Text>
          <View style={styles.childDetailsToggleRow}>
            <Text style={styles.childDetailsToggleLabel}>Required SEN assistance</Text>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: senRequired }}
              style={[styles.childDetailsToggle, senRequired ? styles.childDetailsToggleOn : null]}
              onPress={() => setSenRequired((value) => !value)}
            >
              <View style={[styles.childDetailsToggleThumb, senRequired ? styles.childDetailsToggleThumbOn : null]}>
                {senRequired ? <Feather name="check" size={12} color="#0ABAB5" /> : null}
              </View>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !fullName.trim() }}
            style={[styles.profileFlowPrimaryButton, !fullName.trim() || saving ? styles.profileFlowPrimaryButtonDisabled : null]}
            disabled={!fullName.trim() || saving}
            onPress={async () => {
              const name = fullName.trim()
              if (!name) return
              const dob = birthday.trim() ? isoFromBirthday(birthday) : null
              if (birthday.trim() && !dob) {
                Alert.alert("Invalid birthday", "Please enter the birthday as DD/MM/YYYY, for example 02/10/2010.")
                return
              }
              setSaving(true)
              try {
                const created = await apiRequest<{ data?: { id?: number } }>("/student/profiles", {
                  token: session.token,
                  method: "POST",
                  body: {
                    full_name: name,
                    ...(dob ? { date_of_birth: dob } : {}),
                    ...(phone.trim() ? { contact_number: phone } : {}),
                    ...(idCard.trim() ? { id_last_four: idCard.trim().slice(-4) } : {}),
                    ...(senRequired ? { medical_notes: "SEN assistance required" } : {}),
                  },
                })
                const profileId = created.data?.id
                if (profileId && photo) {
                  await apiRequest("/student/me/photo", {
                    token: session.token,
                    method: "POST",
                    body: { profile_id: profileId, image: photo.dataUrl },
                  })
                }
                await refresh()
                Alert.alert("Child added", `${name}'s profile has been created.`)
                navigation.goBack()
              } catch (err) {
                const msg = errorMessage(err)
                Alert.alert(
                  "Save failed",
                  /404/.test(msg)
                    ? "The API running on port 3003 is an old process. Restart ClassZ-api with npm start, then try again."
                    : msg,
                )
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.profileFlowPrimaryText}>Add</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function FavouriteScreen({
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const { favourites, favouritesAvailable, toggleFavourite } = useAccountData()
  const cards: {
    key: string
    title: string
    price: number
    rating: number
    location: string
    image?: string | null
    sen: boolean
    type: "centre" | "course"
    id: number
    centreId: string
  }[] = favourites.flatMap((item): {
    key: string
    title: string
    price: number
    rating: number
    location: string
    image?: string | null
    sen: boolean
    type: "centre" | "course"
    id: number
    centreId: string
  }[] => {
    if (item.item_type === "centre") {
      const centre = flowAppState.centres.find((row) => row.id === String(item.item_id))
      if (!centre) return []
      return [{ key: `centre-${centre.id}`, title: centre.name, price: centre.priceFrom, rating: centre.rating, location: centre.location, image: centre.imageUrl, sen: centre.supportsSen, type: "centre" as const, id: item.item_id, centreId: centre.id }]
    }
    const program = flowAppState.programs.find((row) => row.id === String(item.item_id))
    if (!program) return []
    return [{ key: `course-${program.id}`, title: program.title, price: program.price, rating: 0, location: program.location, image: program.imageUrl, sen: false, type: "course" as const, id: item.item_id, centreId: program.centreId || "" }]
  })

  return (
    <SafeAreaView style={styles.profileScreen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title="Favourite" />
      <ScrollView style={styles.page} contentContainerStyle={styles.favouriteContent} showsVerticalScrollIndicator={false}>
        <Pressable accessibilityRole="button" accessibilityLabel="Filter" style={styles.searchFilterButton}>
          <Text style={styles.favouriteFilter}>Filter</Text>
        </Pressable>
        {!favouritesAvailable ? (
          <Text style={styles.programListEmpty}>Saving favourites isn't available yet.</Text>
        ) : cards.length === 0 ? (
          <Text style={styles.programListEmpty}>You have not saved any centres or programs yet.</Text>
        ) : cards.map((card) => (
          <Pressable
            key={card.key}
            style={styles.favouriteCard}
            onPress={() => {
              setFlowAppState((prev) => ({
                ...prev,
                selectedCentreId: card.centreId || prev.selectedCentreId,
                selectedProgramId: card.type === "course" ? String(card.id) : prev.selectedProgramId,
              }))
              navigation.navigate(card.type === "course" ? "ClassOptionApp" : "CentreDetailApp")
            }}
          >
            <View style={styles.favouriteImageWrap}>
              <Image source={card.image ? { uri: card.image } : { uri: FIGMA_ASSETS.main.recommend2 }} style={styles.favouriteImage} resizeMode="cover" />
              {card.sen ? (
                <View style={styles.favouriteSenBadge}>
                  <Feather name="check-circle" size={12} color="#222222" />
                  <Text style={styles.favouriteSenText}>SEN</Text>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove favourite"
                hitSlop={8}
                style={styles.favouriteHeart}
                onPress={(event) => {
                  event.stopPropagation()
                  toggleFavourite(card.type, card.id).catch((err) => Alert.alert("Favourites", errorMessage(err)))
                }}
              >
                <MaterialCommunityIcons name="heart" size={24} color="#FFFFFF" />
              </Pressable>
            </View>
            <View style={styles.favouriteCardBody}>
              <View style={styles.favouriteTitleRow}>
                <Text style={styles.favouriteCardTitle} numberOfLines={1}>{card.title}</Text>
                {card.rating > 0 ? (
                  <View style={styles.favouriteRatingRow}>
                    <MaterialCommunityIcons name="star" size={16} color="#222222" />
                    <Text style={styles.favouriteRating}>{card.rating.toFixed(2)}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.favouriteMetaRow}>
                <Text style={styles.favouriteMeta}>
                  <Text style={styles.favouritePrice}>${card.price}</Text>
                  {" lesson"}
                </Text>
                {card.location ? (
                  <>
                    <View style={styles.figmaDot} />
                    <Text style={styles.favouriteLocation}>{card.location}</Text>
                  </>
                ) : null}
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.favouriteBottomNav}>
        {([
          ["Home", "home"],
          ["Search", "search"],
          ["Schedule", "schedule"],
          ["Analytics", "analytics"],
        ] as const).map(([screen, key]) => (
          <Pressable key={screen} style={styles.favouriteBottomNavItem} onPress={() => navigation.navigate("AppTabs", { screen })}>
            <Image
              source={NAV_ICONS[screen]}
              style={[styles.realTabIcon, { tintColor: key === "search" ? "#3BC8C4" : "#7A7A7A" }]}
            />
          </Pressable>
        ))}
        <Pressable style={styles.favouriteBottomNavItem} onPress={() => navigation.navigate("AppTabs", { screen: "Profile" })}>
          <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.profileTabAvatar} resizeMode="cover" />
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

function ReservationAppScreen({
  navigation,
  route,
  session,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  route: { params?: { schedule?: ClassScheduleOption } }
  session: Session
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const active = flowAppState.programs.find((p) => p.id === flowAppState.selectedProgramId) || null
  const centre = flowAppState.centres.find((item) => item.id === (active?.centreId || flowAppState.selectedCentreId)) || null
  const student = selectedStudentOf(flowAppState)
  const selectedBookingChild = student
  const { account, classes, refresh } = useAccountData()
  const schedule = route.params?.schedule || (active ? schedulesForProgram(active, classes)[0] : undefined)
  const [datesExpanded, setDatesExpanded] = useState(false)
  const [reserving, setReserving] = useState(false)
  const lessonCount = schedule?.lessonCount || 0
  const lessonTotal = (schedule?.price || 0) * lessonCount
  const limitedDiscount = schedule?.originalPrice ? (schedule.originalPrice - schedule.price) * lessonCount : 0
  const platformFee = schedule ? 5 : 0
  // The centre confirms enrollment and any applicable discount before charging.
  const promoteDiscount = 0
  const total = schedule ? (schedule.originalPrice ?? schedule.price) * lessonCount + platformFee - promoteDiscount : 0
  const attendeeAvatars = [
    FIGMA_ASSETS.reservation.host,
    FIGMA_ASSETS.reservation.coach,
    selectedBookingChild.image,
  ]

  const appliedPromoteCode = flowAppState.couponCode.trim()

  if (!active || !centre || !schedule) {
    return (
      <SafeAreaView style={styles.classOptionScreen} edges={["top", "bottom"]}>
        <ProfileFlowHeader navigation={navigation} title="Reservation" />
        <Text style={styles.programListEmpty}>Choose a published class time before reserving.</Text>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.classOptionScreen} edges={["top", "bottom"]}>
      <View style={styles.programListHeader}>
        <Pressable
          accessibilityLabel="Back"
          hitSlop={10}
          style={styles.programListBackButton}
          onPress={() => navigation.goBack()}
        >
          <Feather name="arrow-left" size={19} color="#777777" />
        </Pressable>
        <Text style={styles.programListHeaderTitle}>Reservation</Text>
        <View style={styles.programListHeaderSpacer} />
          </View>

      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.reservationContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.reservationCard}>
          <View style={styles.reservationProgramRow}>
            <Image
              source={active.imageUrl ? { uri: active.imageUrl } : { uri: FIGMA_ASSETS.reservation.program }}
              style={styles.reservationProgramImage}
              resizeMode="cover"
            />
            <View style={styles.reservationProgramCopy}>
              <Text style={styles.reservationProgramTitle}>{active.title}</Text>
              <View style={styles.reservationMetaRow}>
                <Feather name="globe" size={14} color="#8A8A8A" />
                <Text style={styles.reservationMetaText}>{schedule.language}</Text>
        </View>
              <View style={styles.reservationMetaRow}>
                <Feather name="map-pin" size={14} color="#8A8A8A" />
                <Text style={styles.reservationMetaText}>{schedule.address}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.reservationCard}>
          <View style={styles.reservationDatesTitle}>
            <Text style={styles.reservationDateCount}>{lessonCount} lessons</Text>
            <View style={styles.figmaDot} />
            <Text style={styles.reservationDateRange}>{schedule.dateRange}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={datesExpanded ? "Hide full dates" : "Show full dates"}
            accessibilityState={{ expanded: datesExpanded }}
            style={styles.reservationDatesToggle}
            onPress={() => setDatesExpanded((open) => !open)}
          >
            <Text style={styles.reservationDatesToggleText}>Hide full dates</Text>
            <Feather name={datesExpanded ? "chevron-up" : "chevron-down"} size={16} color="#8A8A8A" />
          </Pressable>
          {datesExpanded ? <LessonDateRows dates={schedule.lessonDates} /> : null}
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.reservationSection}>
          <Text style={styles.reservationSectionTitle}>Hosted by</Text>
          <View style={styles.reservationPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.reservationPersonImage} resizeMode="cover" />
            <View style={styles.reservationHostCopy}>
              <Text style={styles.reservationPersonName}>{centre.detailName || centre.name}</Text>
            </View>
            {centre.rating > 0 ? (
              <View style={styles.reservationRating}>
                <MaterialCommunityIcons name="star" size={16} color="#222222" />
                <Text style={styles.reservationRatingText}>{centre.rating.toFixed(2)}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.reservationPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.reservationPersonImage} resizeMode="cover" />
            <View style={styles.reservationHostCopy}>
              <Text style={styles.reservationPersonName}>{schedule.coachName}</Text>
              <Text style={styles.reservationPersonMeta}>Program Coach</Text>
            </View>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.reservationSection}>
          <Text style={styles.reservationSectionTitle}>Booking for</Text>
          <View style={styles.reservationPersonRow}>
            <Image source={{ uri: selectedBookingChild.image }} style={styles.reservationPersonImage} resizeMode="cover" />
            <Text style={styles.reservationBookingName}>{student.name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Switch child" hitSlop={8} onPress={() => navigation.navigate("SelectChildApp")}>
              <Text style={styles.reservationSwitch}>Switch</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.reservationSection}>
          <View style={styles.reservationPayHeader}>
            <Text style={styles.reservationSectionTitle}>Pay with</Text>
            <Text style={styles.reservationStripe}>
              Powered by <Text style={styles.reservationStripeWord}>stripe</Text>
            </Text>
          </View>
          <Text style={styles.reservationPayMethodLabel}>Payment method</Text>
          <View style={styles.reservationPaymentRow}>
            <View style={styles.reservationPaymentIcons}>
              {PAYMENT_ICONS.map((icon) => (
                <SvgXml key={icon.id} xml={icon.xml} width={icon.width} height={icon.height} />
              ))}
            </View>
            <Text style={styles.reservationSwitch}>Add</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Promote code" hitSlop={8} onPress={() => navigation.navigate("PromoteCodeApp")}>
            <View style={styles.reservationCouponRow}>
              {appliedPromoteCode ? <MaterialCommunityIcons name="check-circle-outline" size={16} color="#0ABAB5" /> : null}
              <Text style={[styles.reservationPromote, appliedPromoteCode ? styles.reservationCouponCode : null]}>
                {appliedPromoteCode || "Promote code"}
              </Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.reservationDivider} />

        <View style={styles.reservationSummaryCard}>
          <Text style={styles.reservationPriceLine}>
            {schedule.originalPrice ? (
              <Text style={styles.reservationPriceOriginal}>${schedule.originalPrice} </Text>
            ) : null}
            <Text style={styles.reservationPriceNow}>${schedule.price}</Text>
            <Text style={styles.reservationPriceUnit}> lesson</Text>
          </Text>
          <Text style={styles.reservationScheduleMeta}>
            <Text style={styles.reservationScheduleCount}>{lessonCount} lessons</Text>
            {"  ·  "}
            {schedule.dateRange}
          </Text>
          <View style={styles.reservationAttendeeRow}>
            <View style={styles.classOptionAvatarStack}>
              {attendeeAvatars.map((avatar, index) => (
                <Image
                  key={`reservation-avatar-${index}`}
                  source={{ uri: avatar }}
                  style={[styles.reservationAttendeeAvatar, index === 0 ? null : styles.classOptionAvatarOverlap]}
                  resizeMode="cover"
                />
            ))}
          </View>
            <Text style={styles.reservationGoingText}>+{schedule.goingCount} Going</Text>
            <Text style={styles.reservationSpotsText}>{schedule.spotsLeft} spots left</Text>
        </View>
          <Text style={styles.reservationProtectText}>
            Your booking is protected by <ZCareWord style={styles.reservationProtectName} />
          </Text>
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reserve ${lessonCount} lessons from ${schedule.dateRange}`}
            style={styles.reservationReserveButton}
            disabled={reserving}
          onPress={async () => {
            if (!student.id) {
              Alert.alert("Select a child", "Add or select a child profile before reserving.")
              return
            }
            if (!active?.id) {
              Alert.alert("No course selected")
              return
            }
            const matchedClass = classes.find((row) => {
              const code = (active.programCode || "").trim().toLowerCase()
              const rowCode = String(row.program_code || "").trim().toLowerCase()
              if (code && rowCode && rowCode === code) return true
              if (active.centreId && row.center_id != null && String(row.center_id) === active.centreId) {
                return String(row.name || "").toLowerCase().includes(active.title.toLowerCase())
              }
              return false
            })
            setReserving(true)
            try {
              await apiRequest("/student/enrollment-requests",{token:session.token,method:"POST",body:{profile_id:Number(student.id),class_ids:schedule.classIds,coupon_code:flowAppState.couponCode||undefined}})
              const booking = {
                id: `b${Date.now()}`,
                programId: active.id,
                title: active.title,
                lessonCount,
                dateRange: schedule.dateRange,
                total,
              }
              setFlowAppState((prev) => ({ ...prev, bookings: [booking, ...prev.bookings] }))
              await refresh()
              navigation.navigate("ReservationConfirmedApp", { schedule, total })
            } catch (err) {
              Alert.alert("Reservation failed", errorMessage(err))
            } finally {
              setReserving(false)
            }
          }}
        >
            <Text style={styles.reservationReserveButtonText}>{reserving ? "Reserving…" : "Reserve"}</Text>
        </Pressable>
          <View style={styles.reservationBreakdown}>
            <View style={styles.reservationBreakdownRow}>
              <Text style={styles.reservationBreakdownLabel}>{schedule.price} x {lessonCount} lessons</Text>
              <Text style={styles.reservationBreakdownValue}>${formatAmount(lessonTotal)}</Text>
            </View>
            {limitedDiscount ? (
              <View style={styles.reservationBreakdownRow}>
                <Text style={styles.reservationBreakdownLabel}>Limited discount</Text>
                <Text style={styles.reservationDiscountValue}>-${formatAmount(limitedDiscount)}</Text>
              </View>
            ) : null}
            {promoteDiscount ? (
              <View style={styles.reservationBreakdownRow}>
                <View style={styles.reservationCouponRow}>
                  <MaterialCommunityIcons name="check-circle-outline" size={16} color="#0ABAB5" />
                  <Text style={styles.reservationCouponCode}>{appliedPromoteCode}</Text>
                </View>
                <Text style={styles.reservationDiscountValue}>-${promoteDiscount}</Text>
              </View>
            ) : null}
            <View style={styles.reservationBreakdownRow}>
              <Text style={styles.reservationBreakdownLabel}>Platform fee</Text>
              <Text style={styles.reservationBreakdownValue}>${platformFee}</Text>
            </View>
            <View style={styles.reservationTotalRow}>
              <Text style={styles.reservationTotalLabel}>Total (HKD)</Text>
              <Text style={styles.reservationTotalValue}>${formatAmount(total)}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.reservationFinePrint}>
          <ZCareWord style={styles.reservationFineBrand} />
          {" "}helps protect your ClassZ booking by supporting class records, photos, coach feedback, and service-related issues under platform policy.{" "}
          <Text style={styles.reservationLearnMore}>Learn More</Text>
        </Text>
        <Text style={styles.reservationFinePrint}>
          By paying, you agree to our <Text style={styles.reservationLink}>Cancellation Policy</Text>,{" "}
          <Text style={styles.reservationLink}>Refund Policy</Text>, and{" "}
          <Text style={styles.reservationLink}>Terms and Conditions</Text>. Confirmed bookings are non-refundable, including sickness or absence. Direct centre arrangements may not be covered by <ZCareWord /> or ClassZ Passport.
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

function ReservationConfirmedScreen({
  navigation,
  route,
  flowAppState,
}: {
  navigation: any
  route: { params: { schedule: ClassScheduleOption; total: number } }
  flowAppState: FlowAppState
}) {
  const active = flowAppState.programs.find((item) => item.id === flowAppState.selectedProgramId) || null
  const centre = flowAppState.centres.find((item) => item.id === flowAppState.selectedCentreId) || null
  const student = selectedStudentOf(flowAppState)
  const selectedBookingChild = student
  const { schedule, total } = route.params

  const openTimetable = () => navigation.navigate("AppTabs", { screen: "Schedule" })

  return (
    <SafeAreaView style={styles.confirmedScreen} edges={["top", "bottom"]}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.confirmedContent}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close confirmation"
          hitSlop={10}
          style={styles.confirmedCloseButton}
          onPress={openTimetable}
        >
          <Feather name="x" size={18} color="#8A8A8A" />
        </Pressable>

        <View style={styles.confirmedDivider} />

        <Text style={styles.confirmedTitle}>Your booking request has been{"\n"}sent to the centre!</Text>
        <Text style={styles.confirmedPrompt}>Your centre will confirm your place and payment. No payment has been taken.</Text>

        <View style={styles.confirmedProgramCard}>
          <Image
            source={{ uri: FIGMA_ASSETS.reservation.program }}
            style={styles.confirmedProgramImage}
            resizeMode="cover"
          />
          <View style={styles.confirmedProgramCopy}>
            <Text style={styles.confirmedProgramTitle}>{active?.title || "Program"}</Text>
            <View style={styles.confirmedMetaRow}>
              <Feather name="globe" size={14} color="#777777" />
              <Text style={styles.confirmedMetaText}>{schedule.language}</Text>
            </View>
            <View style={styles.confirmedMetaRow}>
              <Feather name="map-pin" size={14} color="#777777" />
              <Text style={styles.confirmedMetaText}>{schedule.address}</Text>
            </View>
          </View>
        </View>

        <View style={styles.confirmedDivider} />

        <View style={styles.confirmedSection}>
          <Text style={styles.confirmedSectionTitle}>Hosted by</Text>
          <View style={styles.confirmedPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.confirmedAvatar} resizeMode="cover" />
            <Text style={styles.confirmedPersonNameFill}>{centre?.detailName || centre?.name || "Centre"}</Text>
            {centre && centre.rating > 0 ? (
              <View style={styles.confirmedRating}>
                <MaterialCommunityIcons name="star" size={16} color="#222222" />
                <Text style={styles.confirmedRatingText}>{centre.rating.toFixed(2)}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.confirmedPersonRow}>
            <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.confirmedAvatar} resizeMode="cover" />
            <View style={styles.confirmedPersonCopy}>
              <Text style={styles.confirmedPersonName}>{schedule.coachName}</Text>
              <Text style={styles.confirmedPersonRole}>Program Coach</Text>
            </View>
          </View>
        </View>

        <View style={styles.confirmedDivider} />

        <View style={styles.confirmedSection}>
          <Text style={styles.confirmedSectionTitle}>Booking for</Text>
          <View style={styles.confirmedPersonRow}>
            <Image source={{ uri: selectedBookingChild.image }} style={styles.confirmedAvatar} resizeMode="cover" />
            <Text style={styles.confirmedPersonNameFill}>{student.name}</Text>
          </View>
        </View>

        <View style={styles.confirmedDivider} />

        <View style={styles.confirmedPaymentRow}>
          <Text style={styles.confirmedPaymentLabel}>Payment amount</Text>
          <Text style={styles.confirmedPaymentValue}>${formatAmount(total)}</Text>
        </View>

        <View style={styles.confirmedDivider} />

        <View style={styles.confirmedFooter}>
          <Text style={styles.confirmedPrompt}>Want to check your schedule?</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to timetable"
            style={styles.confirmedTimetableButton}
            onPress={openTimetable}
          >
            <Text style={styles.confirmedTimetableButtonText}>Go to Timetable</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const PROMOTE_TERMS = [
  "The voucher can be applied to enrollment of $220 or more.",
  "ClassZ reserves the right to adjust, suspend, or cancel any vouchers, discounts, and promotion at its discretion without prior notice.",
  "Certain vouchers will be distributed at random, and the discount amount will be based on the amount shown on the voucher. ClassZ reserves the right to adjust, suspend, or cancel any vouchers, discounts, or promotions at its sole discretion without prior notice.",
  "This voucher can only be used at the designated centres specified in the promotions.",
  "Not applicable to orders with fixed price items.",
]

function SelectChildScreen({
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  return (
    <SafeAreaView style={styles.classOptionScreen} edges={["top", "bottom"]}>
      <View style={styles.programListHeader}>
        <Pressable accessibilityLabel="Back" hitSlop={10} style={styles.programListBackButton} onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={19} color="#777777" />
        </Pressable>
        <Text style={styles.programListHeaderTitle}>Select Child</Text>
        <View style={styles.programListHeaderSpacer} />
      </View>
      <ScrollView style={styles.page} contentContainerStyle={styles.childSelectContent} showsVerticalScrollIndicator={false}>
        {flowAppState.students.map((child) => {
          const selected = child.id === flowAppState.selectedStudentId
          return (
            <Pressable
              key={child.id}
              accessibilityRole="button"
              accessibilityLabel={`Select ${child.name}`}
              accessibilityState={{ selected }}
              style={[styles.childCard, selected ? styles.childCardSelected : null]}
              onPress={() => {
                setFlowAppState((prev) => ({ ...prev, selectedStudentId: child.id }))
                navigation.goBack()
              }}
            >
              <View style={styles.childCardRow}>
                <View style={styles.childCardIdentity}>
                  <View style={styles.childCardAvatar}>
                    <Image
                      source={{ uri: child.image }}
                      style={[
                        styles.childCardAvatarImage,
                        { transform: [{ scale: child.imageScale }, { translateY: child.imageOffsetY }] },
                      ]}
                      resizeMode="cover"
                    />
                  </View>
                  <Text style={styles.childCardName}>{child.name}</Text>
                </View>
                <View style={styles.childCardStats}>
                  <View style={[styles.childLevelBadge, child.level === "Beginner" ? styles.childLevelBeginner : styles.childLevelAchiever]}>
                    <Text style={[styles.childLevelText, child.level === "Beginner" ? styles.childLevelBeginnerText : styles.childLevelAchieverText]}>
                      {child.level}
                    </Text>
                  </View>
                  <Text style={styles.childCardYearValue}>{child.years > 0 ? child.years : "—"}</Text>
                  <Text style={styles.childCardYearLabel}>Years on ClassZ</Text>
                  <View style={styles.childCardDivider} />
                  <View style={styles.childSchoolRow}>
                    <Text style={styles.childSchoolName}>
                      <Text style={styles.childSchoolMark}>z</Text>
                      .school
                    </Text>
                    <Text style={[styles.childSchoolStatus, child.connected ? styles.childSchoolConnected : styles.childSchoolMuted]}>
                      {child.connected ? "connected" : "not connected"}
                    </Text>
                  </View>
                  <View style={styles.childCardDivider} />
                  <View style={styles.childCardMetaRow}>
                    <View style={styles.childCardMeta}>
                      <MaterialCommunityIcons name="gender-male" size={14} color="#0ABAB5" />
                      <Text style={styles.childCardMetaText}>Age {child.age}</Text>
                    </View>
                    {child.sen ? (
                      <View style={styles.childCardMeta}>
                        <MaterialCommunityIcons name="check-circle-outline" size={14} color="#777777" />
                        <Text style={styles.childCardMetaText}>SEN</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
            </Pressable>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

type ApiCoupon = {
  id?: number | string
  code?: string
  title?: string
  amount?: number | string
  min_spend?: number | string
  expires_at?: string | null
}

function PromoteCodeScreen({
  navigation,
  session,
  setFlowAppState,
}: {
  navigation: any
  session: Session
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const [code, setCode] = useState("")
  const [termsCoupon, setTermsCoupon] = useState<ApiCoupon | null>(null)
  const [coupons, setCoupons] = useState<ApiCoupon[]>([])
  const [available, setAvailable] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    apiRequest<{ data: ApiCoupon[] }>("/student/coupons", { token: session.token })
      .then((res) => {
        if (!cancelled) setCoupons(res.data || [])
      })
      .catch((err) => {
        if (cancelled) return
        if (isMissingRoute(err)) setAvailable(false)
      })
    return () => {
      cancelled = true
    }
  }, [session.token])

  const claimCode = async (nextCode: string) => {
    const trimmed = nextCode.trim()
    if (!trimmed || busy) return
    if (!available) {
      Alert.alert("Promote code", "Coupons aren't available yet.")
      return
    }
    setBusy(true)
    try {
      await apiRequest("/student/coupons/claim", {
        token: session.token,
        method: "POST",
        body: { code: trimmed },
      })
      setFlowAppState((prev) => ({ ...prev, couponCode: trimmed.toUpperCase() }))
      navigation.goBack()
    } catch (err) {
      if (isMissingRoute(err)) {
        setAvailable(false)
        Alert.alert("Promote code", "Coupons aren't available yet.")
      } else {
        Alert.alert("Promote code", errorMessage(err))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.classOptionScreen} edges={["top", "bottom"]}>
      <View style={styles.programListHeader}>
        <Pressable accessibilityLabel="Back" hitSlop={10} style={styles.programListBackButton} onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={19} color="#777777" />
        </Pressable>
        <Text style={styles.programListHeaderTitle}>Promote Code</Text>
        <View style={styles.programListHeaderSpacer} />
      </View>
      <ScrollView style={styles.page} contentContainerStyle={styles.promoteContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.promoteInput}>
          <TextInput
            style={styles.promoteInputField}
            placeholder="Promote code"
            placeholderTextColor="#B0B0B0"
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Redeem promote code" hitSlop={8} onPress={() => claimCode(code)}>
            <Text style={styles.promoteRedeem}>{busy ? "..." : "Redeem"}</Text>
          </Pressable>
        </View>
        {!available ? (
          <Text style={styles.programListEmpty}>Coupons aren't available yet.</Text>
        ) : coupons.length === 0 ? (
          <Text style={styles.programListEmpty}>You don't have any coupons yet.</Text>
        ) : coupons.map((coupon) => {
          const label = coupon.title || coupon.code || "Coupon"
          const amount = coupon.amount != null && coupon.amount !== "" ? String(coupon.amount) : ""
          return (
            <View key={String(coupon.id || coupon.code)} style={styles.promoteCard}>
                <View style={styles.promoteCardHeader}>
                  <View style={styles.promoteOfferRow}>
                    <View style={styles.promoteTicketIcon}>
                      <MaterialCommunityIcons name="ticket-percent" size={12} color="#FFFFFF" />
                    </View>
                    <Text style={styles.promoteOffer}>{amount ? `$${amount} OFF` : label}</Text>
                  </View>
                  {coupon.expires_at ? <Text style={styles.promoteExpiry}>Until {formatScheduleDate(coupon.expires_at)}</Text> : null}
                </View>
              <View style={styles.promoteCardBody}>
                <View style={styles.promoteCardCopy}>
                  {coupon.min_spend != null && coupon.min_spend !== "" ? <Text style={styles.promoteSpend}>Min. spend ${coupon.min_spend}</Text> : null}
                  <Pressable accessibilityRole="button" accessibilityLabel="Coupon terms" style={styles.promoteCentresRow} onPress={() => setTermsCoupon(coupon)}>
                    <Text style={styles.promoteCentres}>Selected centres only</Text>
                    <Feather name="chevron-down" size={14} color="#8A8A8A" />
                  </Pressable>
                </View>
                {coupon.code ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Use ${coupon.code}`} style={styles.promoteUseButton} onPress={() => claimCode(coupon.code || "")}>
                    <Text style={styles.promoteUseText}>Use</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          )
        })}
      </ScrollView>
      <Modal visible={termsCoupon != null} transparent animationType="slide" onRequestClose={() => setTermsCoupon(null)}>
        <View style={styles.promoteSheetRoot}>
          <Pressable accessibilityLabel="Close terms" style={styles.promoteSheetBackdrop} onPress={() => setTermsCoupon(null)} />
          <View style={styles.promoteSheet}>
            <Pressable accessibilityLabel="Close" hitSlop={8} style={styles.promoteSheetClose} onPress={() => setTermsCoupon(null)}>
              <Feather name="x" size={16} color="#777777" />
            </Pressable>
            <Text style={styles.promoteSheetTitle}>Terms of use</Text>
            <View style={styles.promoteOfferRow}>
              <View style={styles.promoteTicketIcon}>
                <MaterialCommunityIcons name="ticket-percent" size={12} color="#FFFFFF" />
              </View>
              <Text style={styles.promoteOffer}>
                {termsCoupon?.amount != null && termsCoupon.amount !== "" ? `$${termsCoupon.amount} OFF` : (termsCoupon?.title || termsCoupon?.code || "Coupon")}
              </Text>
            </View>
            {termsCoupon?.min_spend != null && termsCoupon.min_spend !== "" ? (
              <Text style={styles.promoteSpend}>Min. spend ${termsCoupon.min_spend}</Text>
            ) : null}
            <Text style={styles.promoteCentres}>Selected centres only</Text>
            {termsCoupon?.expires_at ? (
              <Text style={styles.promoteExpiry}>Expires on {formatScheduleDate(termsCoupon.expires_at)}</Text>
            ) : null}
            <View style={styles.promoteTerms}>
              {PROMOTE_TERMS.map((term) => (
                <View key={term} style={styles.promoteTermRow}>
                  <Text style={styles.promoteTermBullet}>•</Text>
                  <Text style={styles.promoteTermText}>{term}</Text>
                </View>
              ))}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Got it" style={styles.reservationReserveButton} onPress={() => setTermsCoupon(null)}>
              <Text style={styles.reservationReserveButtonText}>Got it</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

function LearningRecordsAppScreen({
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const { learning } = useAccountData()
  const selected = selectedStudentOf(flowAppState)
  const lessons = learning?.lessons || []
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
        <Text style={styles.pageTitle}>Learning Records</Text>
        {flowAppState.students.length === 0 ? (
          <Text style={styles.cardMeta}>Child profiles appear after the centre publishes them.</Text>
        ) : flowAppState.students.map((s) => (
          <Pressable
            key={s.id}
            style={[styles.card, styles.elevatedCard, s.id === selected.id ? styles.cardActive : null]}
            onPress={() => setFlowAppState((prev) => ({ ...prev, selectedStudentId: s.id }))}
          >
            <View style={styles.profileHeader}>
              <Image source={{ uri: s.image }} style={styles.profileAvatarSmall} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{s.name}</Text>
                <Text style={styles.cardMeta}>{s.parent}{s.phone ? ` · ${s.phone}` : ""}</Text>
              </View>
            </View>
          </Pressable>
        ))}
        {lessons.length === 0 ? (
          <Text style={styles.cardMeta}>Learning records from your centres will show up here.</Text>
        ) : lessons.map((lesson) => (
          <View key={lesson.id} style={[styles.card, styles.elevatedCard]}>
            <Text style={styles.cardTitle}>{lesson.title}</Text>
            <Text style={styles.cardMeta}>{lesson.center_name || lesson.location || ""}</Text>
            <Text style={styles.cardMeta}>{lesson.record_count ? `${lesson.record_count} records` : lesson.latest_at ? formatScheduleDate(lesson.latest_at) : ""}</Text>
          </View>
        ))}
        <Pressable style={styles.primaryButton} onPress={() => navigation.navigate("CompanionApp")}>
          <Text style={styles.primaryButtonText}>Learning Companion</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

const INBOX_PIN_LIMIT = 3

function InboxAppScreen({
  navigation,
  locale,
}: {
  navigation: any
  locale: AppLocale
}) {
  const t = tInbox(locale)
  const [query, setQuery] = useState("")
  const [showArchived, setShowArchived] = useState(false)
  const {inbox,updateThread}=useAccountData()
  const [threads,setThreads]=useState<InboxThread[]>([])
  useEffect(()=>setThreads(inbox),[inbox])
  const persistThread=(id:string,change:Record<string,boolean>)=>updateThread(id,change).catch(e=>Alert.alert("Messages",errorMessage(e)))
  const swipeableRefs = useRef<Record<string, Swipeable | null>>({})

  const archivedThreads = threads.filter((thread) => thread.archived)
  const activeThreads = threads
    .filter((thread) => !thread.archived)
    .filter((thread) => {
      const q = query.trim().toLowerCase()
      if (!q) return true
      return thread.centre.toLowerCase().includes(q) || thread.preview.toLowerCase().includes(q)
    })
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))

  const visibleThreads = showArchived
    ? archivedThreads.filter((thread) => {
        const q = query.trim().toLowerCase()
        if (!q) return true
        return thread.centre.toLowerCase().includes(q) || thread.preview.toLowerCase().includes(q)
      })
    : activeThreads

  useEffect(() => {
    navigation.setOptions({
      title: showArchived ? t.archived : t.title,
      headerLeft: () => (
        <Pressable
          onPress={() => {
            if (showArchived) {
              setShowArchived(false)
              return
            }
            navigation.goBack()
          }}
          style={styles.headerBackIconBtn}
          hitSlop={10}
        >
          <Feather name="chevron-left" size={22} color="#111827" />
        </Pressable>
      ),
    })
  }, [navigation, showArchived, t.archived, t.title])

  useEffect(() => {
    if (showArchived && archivedThreads.length === 0) {
      setShowArchived(false)
    }
  }, [showArchived, archivedThreads.length])

  function closeAllSwipeables(exceptId?: string) {
    Object.entries(swipeableRefs.current).forEach(([id, ref]) => {
      if (id !== exceptId) ref?.close()
    })
  }

  function togglePin(threadId: string) {
    const current=threads.find(t=>t.id===threadId)
    if(current)void persistThread(threadId,{pinned:!current.pinned})
    setThreads((prev) => {
      const target = prev.find((item) => item.id === threadId)
      if (!target) return prev
      if (target.pinned) {
        return prev.map((item) => (item.id === threadId ? { ...item, pinned: false } : item))
      }
      const pinnedCount = prev.filter((item) => item.pinned && !item.archived).length
      if (pinnedCount >= INBOX_PIN_LIMIT) {
        Alert.alert(t.pin, t.pinLimit)
        return prev
      }
      return prev.map((item) => (item.id === threadId ? { ...item, pinned: true } : item))
    })
    swipeableRefs.current[threadId]?.close()
  }

  function archiveThread(threadId: string) {
    void persistThread(threadId,{archived:true,pinned:false})
    setThreads((prev) =>
      prev.map((item) => (item.id === threadId ? { ...item, archived: true, pinned: false } : item)),
    )
    swipeableRefs.current[threadId]?.close()
  }

  function unarchiveThread(threadId: string) {
    void persistThread(threadId,{archived:false})
    setThreads((prev) =>
      prev.map((item) => (item.id === threadId ? { ...item, archived: false } : item)),
    )
    swipeableRefs.current[threadId]?.close()
  }

  function deleteThread(threadId: string) {
    void persistThread(threadId,{hidden:true})
    setThreads((prev) => prev.filter((item) => item.id !== threadId))
  }

  function renderRightActions(thread: InboxThread) {
    if (showArchived) {
      return (
        <View style={styles.inboxSwipeActions}>
          <Pressable
            style={[styles.inboxSwipeBtn, styles.inboxSwipeArchive]}
            onPress={() => unarchiveThread(thread.id)}
          >
            <Feather name="archive" size={18} color="#fff" />
            <Text style={styles.inboxSwipeBtnText}>{t.unarchive}</Text>
          </Pressable>
          <Pressable
            style={[styles.inboxSwipeBtn, styles.inboxSwipeDelete]}
            onPress={() => deleteThread(thread.id)}
          >
            <Feather name="trash-2" size={18} color="#fff" />
            <Text style={styles.inboxSwipeBtnText}>{t.delete}</Text>
          </Pressable>
        </View>
      )
    }

    return (
      <View style={styles.inboxSwipeActions}>
        <Pressable
          style={[styles.inboxSwipeBtn, styles.inboxSwipePin]}
          onPress={() => togglePin(thread.id)}
        >
          <MaterialCommunityIcons name={thread.pinned ? "pin-off" : "pin"} size={18} color="#fff" />
          <Text style={styles.inboxSwipeBtnText} numberOfLines={2}>
            {thread.pinned ? t.unpin : t.pin}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.inboxSwipeBtn, styles.inboxSwipeArchive]}
          onPress={() => archiveThread(thread.id)}
        >
          <Feather name="archive" size={18} color="#fff" />
          <Text style={styles.inboxSwipeBtnText}>{t.archive}</Text>
        </Pressable>
        <Pressable
          style={[styles.inboxSwipeBtn, styles.inboxSwipeDelete]}
          onPress={() => deleteThread(thread.id)}
        >
          <Feather name="trash-2" size={18} color="#fff" />
          <Text style={styles.inboxSwipeBtnText}>{t.delete}</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title={showArchived ? t.archived : t.title} />
      <ScrollView style={styles.page} contentContainerStyle={styles.inboxPageContent}>
        {!showArchived && archivedThreads.length > 0 ? (
          <Pressable style={styles.inboxArchivedRow} onPress={() => setShowArchived(true)}>
            <View style={styles.inboxArchivedIconWrap}>
              <Feather name="archive" size={18} color="#5E5E5E" />
            </View>
            <Text style={styles.inboxArchivedText}>{t.archived}</Text>
            <Text style={styles.inboxArchivedCount}>{archivedThreads.length}</Text>
            <Feather name="chevron-right" size={16} color="#B0B0B0" />
          </Pressable>
        ) : null}

        <View style={styles.inboxSearchPad}>
          <View style={styles.searchInputWrap}>
            <Feather name="search" size={16} color="#717171" />
            <TextInput
              style={styles.searchInput}
              placeholder={t.search}
              placeholderTextColor="#717171"
              value={query}
              onChangeText={setQuery}
            />
          </View>
        </View>

        {visibleThreads.length === 0 ? (
          <Text style={[styles.cardMeta, styles.inboxSearchPad]}>{t.empty}</Text>
        ) : (
          visibleThreads.map((thread, idx) => (
            <Swipeable
              key={thread.id}
              ref={(ref) => {
                swipeableRefs.current[thread.id] = ref
              }}
              overshootRight={false}
              friction={2}
              rightThreshold={40}
              renderRightActions={() => renderRightActions(thread)}
              onSwipeableWillOpen={() => closeAllSwipeables(thread.id)}
            >
              <Pressable
                style={styles.inboxThreadRow}
                onPress={() => {
                  closeAllSwipeables()
                  setThreads((prev) =>
                    prev.map((item) => (item.id === thread.id ? { ...item, unread: false } : item)),
                  )
                  navigation.navigate("InboxMessageApp", { threadId: thread.id })
                }}
              >
                <Image
                  source={{ uri: thread.image || FIGMA_ASSETS.reservation.host }}
                  style={styles.inboxThreadAvatar}
                />
                <View style={styles.inboxThreadBody}>
                  <View style={styles.inboxThreadTitleRow}>
                    <Text
                      style={[styles.inboxThreadCentre, thread.unread ? styles.inboxUnreadText : null]}
                      numberOfLines={1}
                    >
                      {thread.centre}
                    </Text>
                    {thread.pinned && !showArchived ? (
                      <MaterialCommunityIcons name="pin" size={14} color="#0ABAB5" />
                    ) : null}
                  </View>
                  <Text
                    style={[styles.inboxThreadPreview, thread.unread ? styles.inboxUnreadText : null]}
                    numberOfLines={1}
                  >
                    {thread.preview}
                  </Text>
                  <View style={styles.inboxThreadMetaRow}>
                    <Text style={styles.inboxThreadMeta}>{thread.date}</Text>
                    <Text style={styles.inboxThreadMeta}>{thread.time}</Text>
                  </View>
                </View>
                {idx < visibleThreads.length - 1 ? <View style={styles.inboxDivider} /> : null}
              </Pressable>
            </Swipeable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function InboxMessageAppScreen({
  navigation,
  route,
  locale,
}: {
  navigation: any
  route: { params: { threadId: string } }
  locale: AppLocale
}) {
  const t = tInbox(locale)
  const {inbox,getMessages,sendMessage:sendToCentre,updateThread}=useAccountData()
  const thread=inbox.find(t=>t.id===route.params.threadId)
  const [draft, setDraft] = useState("")
  const [messages, setMessages] = useState<InboxChatMessage[]>([])
  useEffect(()=>{let active=true;const load=()=>getMessages(route.params.threadId).then(items=>{if(active)setMessages(items)}).catch(e=>{if(active)Alert.alert("Messages",errorMessage(e))});void load();void updateThread(route.params.threadId,{read:true});const timer=setInterval(load,15000);return()=>{active=false;clearInterval(timer)}},[route.params.threadId,getMessages])
  const chatListRef = useRef<ScrollView>(null)

  const [sending,setSending]=useState(false)
  async function sendMessage() {
    const text=draft.trim();if(!text||sending)return;setSending(true)
    try{await sendToCentre(route.params.threadId,text);setMessages(await getMessages(route.params.threadId));setDraft("");chatListRef.current?.scrollToEnd({animated:true})}catch(e){Alert.alert("Messages",errorMessage(e))}finally{setSending(false)}
  }

  if (!thread) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.pageContent}>
          <Text style={styles.cardMeta}>{t.empty}</Text>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.inboxMessageHeader}>
        <Pressable
          accessibilityLabel="Back"
          hitSlop={10}
          style={styles.programListBackButton}
          onPress={() => navigation.goBack()}
        >
          <Feather name="arrow-left" size={19} color="#777777" />
        </Pressable>
        <View style={styles.inboxMessageHeaderCopy}>
          <Text style={styles.inboxMessageHeaderTitle} numberOfLines={2}>
            {thread.centre}
          </Text>
          <Text style={styles.inboxResponseTime}>{t.responseTime(thread.responseTime)}</Text>
        </View>
        <View style={styles.inboxMessageHeaderSpacer} />
      </View>
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={chatListRef}
          style={styles.page}
          contentContainerStyle={styles.inboxChatContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={() => chatListRef.current?.scrollToEnd({ animated: true })}
        >
          <View style={styles.inboxTodayBadge}>
            <Text style={styles.inboxTodayBadgeText}>{t.today}</Text>
          </View>
          {messages.map((msg) => {
            const mine = msg.from === "me"
            return (
              <View key={msg.id} style={[styles.inboxBubbleRow, mine ? styles.inboxBubbleRowMine : null]}>
                {!mine ? (
                  <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.inboxChatAvatarImage} resizeMode="cover" />
                ) : null}
                <View style={[styles.inboxBubbleCol, mine ? styles.inboxBubbleColMine : null]}>
                  <View style={[styles.inboxBubble, mine ? styles.inboxBubbleMine : styles.inboxBubbleCentre]}>
                    <Text style={[styles.inboxBubbleText, mine ? styles.inboxBubbleTextMine : null]}>{msg.text}</Text>
                  </View>
                  <Text style={[styles.inboxBubbleTime, mine ? styles.inboxBubbleTimeMine : null]}>{msg.time}</Text>
                </View>
                {mine ? (
                  <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.inboxChatAvatarImage} resizeMode="cover" />
                ) : null}
              </View>
            )
          })}
        </ScrollView>
        <View style={styles.inboxComposerWrap}>
          <View style={styles.inboxComposerInputWrap}>
            <TextInput
              style={styles.inboxComposerInput}
              placeholder={t.typeMessage}
              placeholderTextColor="#B0B0B0"
              value={draft}
              onChangeText={setDraft}
              multiline
              textAlignVertical="center"
              onFocus={() => requestAnimationFrame(() => chatListRef.current?.scrollToEnd({ animated: true }))}
            />
            <Feather name="camera" size={18} color="#B0B0B0" />
          </View>
          <Pressable style={styles.inboxSendBtn} onPress={sendMessage}>
            <Feather name="send" size={18} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function NotificationAppScreen({ navigation, locale }: { navigation: any; locale: AppLocale }) {
  const t = tNotification(locale)
  const { notifications, classNotices, readIds,markRead:persistRead } = useAccountData()
  const items = getNotificationsLatestFirst(
    [...notifications, ...classNotices].map((row, index) => {
      const item = noticeToNotification(row, index)
      return readIds.includes(item.id) ? { ...item, unread: false } : item
    }),
  )

  function categoryLabel(item: ClassNotification) {
    return item.category === "account" ? t.account : t.classUpdate
  }

  function markRead(id: string) {
    void persistRead(id).catch(e=>Alert.alert("Notifications",errorMessage(e)))
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ProfileFlowHeader navigation={navigation} title={t.title} />
      <ScrollView style={styles.page} contentContainerStyle={styles.notificationPageContent}>
        {items.length === 0 ? (
          <Text style={styles.programListEmpty}>{t.empty}</Text>
        ) : (
          items.map((item, idx) => (
            <Pressable key={item.id} onPress={() => markRead(item.id)} style={styles.notificationItem}>
              <Text style={[styles.notificationCategory, item.unread ? styles.notificationTextUnread : null]}>
                {categoryLabel(item)}
              </Text>
              <View style={styles.notificationSenderRow}>
                <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.notificationAvatar} />
                <Text
                  style={[styles.notificationCentre, item.unread ? styles.notificationTextUnread : null]}
                  numberOfLines={1}
                >
                  {item.centre}
                </Text>
              </View>
              <Text style={[styles.notificationNote, item.unread ? styles.notificationTextUnread : null]}>
                {item.note}
              </Text>
              <View style={styles.notificationMetaRow}>
                <Text style={styles.notificationMeta}>{item.date}</Text>
                <Text style={styles.notificationMeta}>{item.time}</Text>
              </View>
              {idx < items.length - 1 ? <View style={styles.notificationDivider} /> : null}
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function FigmaFlowLibraryScreen({ navigation }: { navigation: any }) {
  const [search, setSearch] = useState("")
  const [group, setGroup] = useState<FigmaFlowGroup | "all">("all")
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const base = group === "all" ? FIGMA_FLOW_ITEMS : FIGMA_FLOW_BY_GROUP[group]
    if (!needle) return base
    return base.filter((item) => item.name.toLowerCase().includes(needle) || item.id.includes(needle))
  }, [search, group])

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.pageContent}>
        <Text style={styles.pageTitle}>Figma Mobile Flow</Text>
        <TextInput value={search} onChangeText={setSearch} style={styles.input} placeholder="Search screen name / node id" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.filterRow}>
            <Pressable style={[styles.filterPill, group === "all" ? styles.filterPillActive : null]} onPress={() => setGroup("all")}>
              <Text style={styles.filterPillText}>All</Text>
            </Pressable>
            {FIGMA_FLOW_GROUPS.map((g) => (
              <Pressable key={g} style={[styles.filterPill, group === g ? styles.filterPillActive : null]} onPress={() => setGroup(g)}>
                <Text style={styles.filterPillText}>{FIGMA_FLOW_GROUP_LABELS[g]}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
        <FlatList
          data={filtered}
          keyExtractor={(item) => `${item.id}-${item.name}`}
          renderItem={({ item }) => (
            <Pressable style={styles.flowItem} onPress={() => navigation.navigate("FigmaFlowDetail", { itemId: item.id })}>
              <Text style={styles.flowTitle}>{item.name}</Text>
              <Text style={styles.flowMeta}>
                {item.id} • {item.group}
              </Text>
            </Pressable>
          )}
        />
      </View>
    </SafeAreaView>
  )
}

function FigmaFlowDetailScreen({ route, navigation }: { route: { params: { itemId: string } }; navigation: any }) {
  const item = findFlowItem(route.params.itemId)
  if (!item) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.pageContent}>
          <Text style={styles.pageTitle}>Flow not found</Text>
        </View>
      </SafeAreaView>
    )
  }

  const flow = FIGMA_FLOW_BY_GROUP[item.group]
  const index = flow.findIndex((it) => it.id === item.id)
  const prev = index > 0 ? flow[index - 1] : null
  const next = index < flow.length - 1 ? flow[index + 1] : null

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.pageContent}>
        <Text style={styles.pageTitle}>{item.name}</Text>
        <View style={styles.card}>
          <Text style={styles.cardMeta}>Node ID: {item.id}</Text>
          <Text style={styles.cardMeta}>Flow Group: {FIGMA_FLOW_GROUP_LABELS[item.group]}</Text>
          <Text style={styles.cardMeta}>Step: {index + 1} / {flow.length}</Text>
          <Text style={styles.cardMeta}>Design source: Figma file `GmdFYzfDwKyURdqdeUnGx2`</Text>
        </View>
        <View style={styles.row}>
          <Pressable style={[styles.secondaryButton, styles.flex1]} disabled={!prev} onPress={() => prev && navigation.replace("FigmaFlowDetail", { itemId: prev.id })}>
            <Text style={styles.secondaryButtonText}>{prev ? `Prev: ${prev.name}` : "No previous"}</Text>
          </Pressable>
          <Pressable style={[styles.primaryButton, styles.flex1]} disabled={!next} onPress={() => next && navigation.replace("FigmaFlowDetail", { itemId: next.id })}>
            <Text style={styles.primaryButtonText}>{next ? `Next: ${next.name}` : "End"}</Text>
          </Pressable>
        </View>
        <FlowPreviewCard item={item} />
        <Pressable style={styles.secondaryButton} onPress={() => navigation.navigate("FlowRunner", { group: item.group, itemId: item.id })}>
          <Text style={styles.secondaryButtonText}>Open flow runner for this group</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

function FlowRunnerScreen({
  route,
  navigation,
  flowAppState,
  setFlowAppState,
}: {
  route: { params: { group: FigmaFlowGroup; itemId?: string } }
  navigation: any
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
}) {
  const { group, itemId } = route.params
  const flow = FIGMA_FLOW_BY_GROUP[group]
  const initialIndex = itemId ? Math.max(flow.findIndex((it) => it.id === itemId), 0) : 0
  const [index, setIndex] = useState(initialIndex)
  const active = flow[index] || null

  useEffect(() => {
    navigation.setOptions({ title: FIGMA_FLOW_GROUP_LABELS[group] })
  }, [group, navigation])

  if (!active) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.pageContent}>
          <Text style={styles.pageTitle}>No items in this flow</Text>
        </View>
      </SafeAreaView>
    )
  }

  function goToFlowName(targetName: string) {
    const idx = flow.findIndex((it) => it.name.toLowerCase().includes(targetName.toLowerCase()))
    if (idx >= 0) setIndex(idx)
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.pageContent}>
        <Text style={styles.pageTitle}>{FIGMA_FLOW_GROUP_LABELS[group]}</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{active.name}</Text>
          <Text style={styles.cardMeta}>Node: {active.id}</Text>
          <Text style={styles.cardMeta}>Step {index + 1} / {flow.length}</Text>
        </View>
        <View style={styles.row}>
          <Pressable style={[styles.secondaryButton, styles.flex1]} disabled={index === 0} onPress={() => setIndex((x) => Math.max(0, x - 1))}>
            <Text style={styles.secondaryButtonText}>Previous</Text>
          </Pressable>
          <Pressable style={[styles.primaryButton, styles.flex1]} disabled={index === flow.length - 1} onPress={() => setIndex((x) => Math.min(flow.length - 1, x + 1))}>
            <Text style={styles.primaryButtonText}>Next</Text>
          </Pressable>
        </View>
        <Pressable style={styles.secondaryButton} onPress={() => navigation.navigate("FigmaFlowDetail", { itemId: active.id })}>
          <Text style={styles.secondaryButtonText}>Open detailed screen card</Text>
        </Pressable>
        <FlowPreviewCard item={active} compact />
        <FlowApplicationSurface item={active} state={flowAppState} setState={setFlowAppState} onGoToFlowName={goToFlowName} />
        <Text style={styles.helperText}>Jump to any step:</Text>
        {flow.map((item, idx) => (
          <Pressable key={item.id} style={[styles.flowItem, idx === index ? styles.flowItemActive : null]} onPress={() => setIndex(idx)}>
            <Text style={styles.flowTitle}>{idx + 1}. {item.name}</Text>
            <Text style={styles.flowMeta}>{item.id}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

function FlowPreviewCard({ item, compact = false }: { item: FigmaFlowItem; compact?: boolean }) {
  return (
    <View style={styles.previewShell}>
      <Text style={styles.previewTitle}>UI Preview</Text>
      <View style={styles.previewPhone}>
        <FlowPreview item={item} compact={compact} />
      </View>
    </View>
  )
}

function FlowPreview({ item, compact = false }: { item: FigmaFlowItem; compact?: boolean }) {
  const name = item.name.toLowerCase()
  if (name.includes("login") || name.includes("account type") || name.includes("register")) {
    return <LoginPreview compact={compact} />
  }
  if (name.includes("main")) return <MainPreview compact={compact} />
  if (name.includes("search")) return <SearchPreview compact={compact} />
  if (name.includes("reservation") || name.includes("booking")) return <ReservationPreview compact={compact} />
  if (name.includes("schedule") || name.includes("calendar") || name.includes("attendance")) return <SchedulePreview compact={compact} />
  if (name.includes("learning companion") || name.includes("rabbit") || name.includes("owl") || name.includes("fox") || name.includes("bee") || name.includes("dolphin") || name.includes("turtle")) {
    return <CompanionPreview compact={compact} />
  }
  if (name.includes("learning record") || name.includes("academic") || name.includes("activity")) {
    return <LearningRecordPreview compact={compact} />
  }
  if (name.includes("profile")) return <ProfilePreview compact={compact} />
  if (name.includes("inbox") || name.includes("message") || name.includes("notification")) return <InboxPreview compact={compact} />
  return <GenericPreview item={item} compact={compact} />
}

function LoginPreview({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <View style={styles.previewLogoWrap}>
        <SvgXml
          xml={LOGIN_SVGS.logoMark}
          width={compact ? 66 : 78}
          height={compact ? 78 : 92}
        />
        <SvgXml xml={LOGIN_SVGS.logoWord} width={105} height={28} />
      </View>
      <View style={styles.loginRoleRow}>
        <Text style={styles.loginRoleTabActive}>User</Text>
        <Text style={styles.loginRoleTab}>Coach</Text>
        <Text style={styles.loginRoleTab}>Centre</Text>
      </View>
      <View style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Login</Text>
      </View>
      <View style={styles.secondaryButton}>
        <Text style={styles.secondaryButtonText}>Register</Text>
      </View>
    </View>
  )
}

function MainPreview({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Recommend you</Text>
      <View style={styles.previewHeroCard}>
        <Image source={{ uri: FIGMA_ASSETS.main.recommend1 }} style={styles.previewHeroImage} />
        <Text style={styles.previewHeroTitle}>Bright Kidz Playgroup Centre</Text>
        <Text style={styles.previewMeta}>$299 lesson • Causeway Bay • ★4.91</Text>
      </View>
      <View style={styles.previewPillsRow}>
        {["Music", "Art", "STEM", "Academic"].map((c) => (
          <View key={c} style={styles.previewPill}>
            <Text style={styles.previewPillText}>{c}</Text>
          </View>
        ))}
      </View>
      {!compact ? (
        <>
          <Image source={{ uri: FIGMA_ASSETS.main.banner }} style={styles.previewBannerImage} />
          <Text style={styles.previewHeading}>Trending Workshop</Text>
          <View style={styles.previewHeroCard}>
            <Image source={{ uri: FIGMA_ASSETS.main.trending1 }} style={styles.previewHeroImage} />
            <Text style={styles.previewHeroTitle}>Homework at Home Workshop</Text>
            <Text style={styles.previewMeta}>12 Apr 2026</Text>
          </View>
        </>
      ) : null}
      {!compact ? <PreviewBottomNav active="home" /> : null}
    </View>
  )
}

function SearchPreview({ compact }: { compact?: boolean }) {
  const cards = [
    { key: "STEM", src: FIGMA_ASSETS.search.stem },
    { key: "Sports", src: FIGMA_ASSETS.search.sports },
    { key: "Academic", src: FIGMA_ASSETS.search.academic },
    { key: "Art", src: FIGMA_ASSETS.search.art },
    { key: "Music", src: FIGMA_ASSETS.search.music },
    { key: "Others", src: FIGMA_ASSETS.search.others },
  ]
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Search</Text>
      <View style={styles.previewSearchInput}>
        <Text style={styles.previewSearchText}>What to learn?</Text>
      </View>
      <View style={styles.previewGrid}>
        {cards.slice(0, compact ? 4 : 6).map((c, idx) => (
          <View key={c.key} style={[styles.previewGridCard, { backgroundColor: previewPalette[idx % previewPalette.length] }]}>
            <Image source={{ uri: c.src }} style={styles.previewGridImage} />
            <View style={styles.previewGridOverlay} />
            <Text style={styles.previewGridText}>{c.key}</Text>
          </View>
        ))}
      </View>
      {!compact ? <PreviewBottomNav active="search" /> : null}
    </View>
  )
}

function ReservationPreview({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Reservation</Text>
      <View style={styles.previewHeroCard}>
        <Image source={{ uri: FIGMA_ASSETS.reservation.program }} style={styles.previewHeroImageTall} />
        <Text style={styles.previewHeroTitle}>ClassZ Guitar Program</Text>
        <Text style={styles.previewMeta}>8 lessons • Oct 23 - Nov 28</Text>
      </View>
      <View style={styles.previewHeroCard}>
        <View style={styles.previewAvatarRow}>
          <Image source={{ uri: FIGMA_ASSETS.reservation.host }} style={styles.previewAvatar} />
          <Image source={{ uri: FIGMA_ASSETS.reservation.coach }} style={styles.previewAvatar} />
          <Image source={{ uri: FIGMA_ASSETS.reservation.child }} style={styles.previewAvatar} />
        </View>
        <Text style={styles.previewHeroTitle}>Hosted by ClassZ Playgroup</Text>
        <Text style={styles.previewMeta}>Athena Yeung • Program Coach</Text>
      </View>
      {!compact ? (
        <View style={styles.previewPriceBlock}>
          <Text style={styles.previewSubHeading}>Pay with</Text>
          <View style={styles.paymentRow}>
            {PAYMENT_ICONS.map((icon) => (
              <SvgXml key={icon.id} xml={icon.xml} width={icon.width} height={icon.height} />
            ))}
          </View>
          <Text style={styles.previewLinkText}>Promote code · Add</Text>
          <Text style={styles.previewPriceNow}>$299 lesson</Text>
          <Text style={styles.previewMeta}>Total (HKD) $3,197</Text>
          <View style={[styles.primaryButton, { marginTop: 8 }]}>
            <Text style={styles.primaryButtonText}>Reserve</Text>
          </View>
        </View>
      ) : null}
      {!compact ? <PreviewBottomNav active="calendar" /> : null}
    </View>
  )
}

function SchedulePreview({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Schedule</Text>
      <View style={styles.previewCalendarBlock}>
        <Text style={styles.previewMeta}>Mon Tue Wed Thu Fri Sat Sun</Text>
        <Text style={styles.previewHeroTitle}>Oct 23 - Nov 28</Text>
      </View>
      {["ClassZ STEM (10:00)", "Art Workshop (14:00)", "Guitar Program (16:00)"].slice(0, compact ? 2 : 3).map((x) => (
        <View key={x} style={styles.previewListRow}>
          <Text style={styles.previewHeroTitle}>{x}</Text>
          <Text style={styles.previewMeta}>Booked</Text>
        </View>
      ))}
    </View>
  )
}

function LearningRecordPreview({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Learning Record</Text>
      <View style={styles.previewStatsRow}>
        <View style={styles.previewStatCard}>
          <Text style={styles.previewStatValue}>31</Text>
          <Text style={styles.previewStatLabel}>Students</Text>
        </View>
        <View style={styles.previewStatCard}>
          <Text style={styles.previewStatValue}>19</Text>
          <Text style={styles.previewStatLabel}>Pending</Text>
        </View>
        <View style={styles.previewStatCard}>
          <Text style={styles.previewStatValue}>12</Text>
          <Text style={styles.previewStatLabel}>Completed</Text>
        </View>
      </View>
      {["Child profile", "Child profile 2", "Child profile 3"].slice(0, compact ? 2 : 3).map((x) => (
        <View key={x} style={styles.previewListRow}>
          <Text style={styles.previewHeroTitle}>{x}</Text>
          <Text style={styles.previewMeta}>2/3 records</Text>
        </View>
      ))}
    </View>
  )
}

function CompanionPreview({ compact }: { compact?: boolean }) {
  const [activeAnimal, setActiveAnimal] = useState<CompanionAnimalKey>("rabbit")
  const animals = [
    { key: "rabbit", name: "Rabbit", color: "#FDDCEC", initial: "R" },
    { key: "owl", name: "Owl", color: "#E6D9FF", initial: "O" },
    { key: "dolphin", name: "Dolphin", color: "#D5EEFF", initial: "D" },
    { key: "turtle", name: "Turtle", color: "#D8F5D0", initial: "T" },
    { key: "fox", name: "Fox", color: "#FFE4CC", initial: "F" },
    { key: "bee", name: "Bee", color: "#FFF4BA", initial: "B" },
  ] as const
  const active = animals.find((x) => x.key === activeAnimal) || animals[0]
  const poses = companionPosesFor(active.key)
  const sectionTitles = ["What may help", "Why we think this", "Supporting companion", "Strategies and next step"]
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Learning Companion</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.companionTabsRow}>
          {animals.map((a) => (
            <Pressable key={a.name} style={[styles.companionTab, a.key === activeAnimal ? styles.companionTabActive : null]} onPress={() => setActiveAnimal(a.key)}>
              <Text style={styles.companionTabText}>{a.name}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={styles.previewCompanionHero}>
        <View style={[styles.companionBadge, { backgroundColor: active.color }]}>
          <Text style={styles.companionBadgeText}>{active.initial}</Text>
        </View>
        <Text style={styles.previewCompanionName}>{active.name}</Text>
        <Text style={styles.previewMeta}>Creative • Curious • Warm</Text>
      </View>
      {sectionTitles.slice(0, compact ? 3 : 4).map((x, idx) => (
        <View key={x} style={styles.previewListRow}>
          <Image source={{ uri: poses[idx] }} style={styles.sectionArtImage} />
          <Text style={styles.previewHeroTitle}>{x}</Text>
          <Text style={styles.previewMeta}>Pose slot</Text>
        </View>
      ))}
      {!compact ? <PreviewBottomNav active="chart" /> : null}
    </View>
  )
}

function ProfilePreview({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Profile</Text>
      <View style={styles.previewHeroCard}>
        <Text style={styles.previewHeroTitle}>Emily Wong</Text>
        <Text style={styles.previewMeta}>Parent account</Text>
      </View>
      {["Child profile", "Settings", "Language", "Change password"].slice(0, compact ? 3 : 4).map((x) => (
        <View key={x} style={styles.previewListRow}>
          <Text style={styles.previewHeroTitle}>{x}</Text>
          <Text style={styles.previewMeta}>Open</Text>
        </View>
      ))}
    </View>
  )
}

function InboxPreview({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>Inbox / Notification</Text>
      {["Class reminder message", "Payment notice", "Center announcement"].slice(0, compact ? 2 : 3).map((x) => (
        <View key={x} style={styles.previewListRow}>
          <Text style={styles.previewHeroTitle}>{x}</Text>
          <Text style={styles.previewMeta}>Just now</Text>
        </View>
      ))}
    </View>
  )
}

function GenericPreview({ item, compact }: { item: FigmaFlowItem; compact?: boolean }) {
  return (
    <View style={styles.previewPage}>
      <Text style={styles.previewHeading}>{item.name}</Text>
      <View style={styles.previewHeroCard}>
        <Text style={styles.previewHeroTitle}>{FIGMA_FLOW_GROUP_LABELS[item.group]}</Text>
        <Text style={styles.previewMeta}>Node {item.id}</Text>
      </View>
      <View style={styles.previewListRow}>
        <Text style={styles.previewHeroTitle}>This screen is connected</Text>
        <Text style={styles.previewMeta}>{compact ? "Runner" : "Detail"}</Text>
      </View>
    </View>
  )
}

function PreviewBottomNav({ active }: { active: "home" | "search" | "calendar" | "chart" | "profile" }) {
  const icons: Array<{ key: "home" | "search" | "calendar" | "chart" | "profile"; src: string }> = [
    { key: "home", src: FIGMA_ASSETS.nav.home },
    { key: "search", src: FIGMA_ASSETS.nav.search },
    { key: "calendar", src: FIGMA_ASSETS.nav.calendar },
    { key: "chart", src: FIGMA_ASSETS.nav.chart },
    { key: "profile", src: FIGMA_ASSETS.nav.profile },
  ]
  return (
    <View style={styles.bottomNavWrap}>
      {icons.map((it) => (
        <View key={it.key} style={[styles.bottomNavIconWrap, active === it.key ? styles.bottomNavIconActive : null]}>
          <Image source={{ uri: it.src }} style={styles.bottomNavIcon} />
        </View>
      ))}
    </View>
  )
}

const previewPalette = ["#0ABAB5", "#F4AE00", "#80AA5B", "#A155FE", "#E22255", "#419AFF"]

type CompanionAnimalKey = "rabbit" | "owl" | "dolphin" | "turtle" | "fox" | "bee"

function assetHostFromEnv(): string {
  const explicit = process.env.EXPO_PUBLIC_WEB_ASSET_BASE_URL
  if (explicit && /^https?:\/\//i.test(explicit)) return explicit.replace(/\/$/, "")
  const api = process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:3003"
  try {
    const u = new URL(api)
    const port = u.port === "3003" ? "3000" : u.port || "3000"
    return `${u.protocol}//${u.hostname}:${port}`
  } catch {
    return "http://localhost:3000"
  }
}

function companionPosesFor(animal: CompanionAnimalKey): string[] {
  const base = `${assetHostFromEnv()}/assets/learning-companion/${animal}`
  const map: Record<CompanionAnimalKey, number[]> = {
    rabbit: [1, 2, 3, 4, 5, 6],
    owl: [7, 8, 9, 10, 11, 12],
    dolphin: [13, 14, 15, 16, 17, 18],
    turtle: [19, 20, 21, 22, 23, 24],
    fox: [25, 26, 27, 28, 29, 30],
    bee: [31, 32, 33, 34, 35, 36],
  }
  return map[animal].map((n) => `${base}/pose-${String(n).padStart(2, "0")}.png`)
}

function programImageFor(category: string): string {
  const c = category.toLowerCase()
  if (c.includes("stem")) return FIGMA_ASSETS.search.stem
  if (c.includes("sport")) return FIGMA_ASSETS.search.sports
  if (c.includes("academic")) return FIGMA_ASSETS.search.academic
  if (c.includes("art")) return FIGMA_ASSETS.search.art
  if (c.includes("music")) return FIGMA_ASSETS.search.music
  return FIGMA_ASSETS.search.others
}

function homeCategoryIcon(category: string): string {
  const c = category.toLowerCase()
  if (c.includes("music")) return FIGMA_ASSETS.search.music
  if (c.includes("art")) return FIGMA_ASSETS.search.art
  if (c.includes("stem")) return FIGMA_ASSETS.search.stem
  return FIGMA_ASSETS.search.academic
}

function companionZSirImage(): string {
  return `${assetHostFromEnv()}/assets/learning-companion/z-sir.png`
}

function AllFlowsOverviewScreen({ navigation }: { navigation: any }) {
  const total = FIGMA_FLOW_ITEMS.length
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.pageContent}>
        <Text style={styles.pageTitle}>Flow Coverage</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{total} mapped screens</Text>
          <Text style={styles.cardMeta}>All Figma groups are wired with route access and runner navigation.</Text>
        </View>
        {FIGMA_FLOW_GROUPS.map((group) => {
          const items = FIGMA_FLOW_BY_GROUP[group]
          return (
            <View key={group} style={styles.card}>
              <Text style={styles.cardTitle}>{FIGMA_FLOW_GROUP_LABELS[group]}</Text>
              <Text style={styles.cardMeta}>{items.length} screens</Text>
              <View style={styles.row}>
                <Pressable style={[styles.secondaryButton, styles.flex1]} onPress={() => navigation.navigate("FlowRunner", { group })}>
                  <Text style={styles.secondaryButtonText}>Run group</Text>
                </Pressable>
                <Pressable style={[styles.primaryButton, styles.flex1]} onPress={() => navigation.navigate("FigmaFlowDetail", { itemId: items[0]?.id })} disabled={!items[0]}>
                  <Text style={styles.primaryButtonText}>Open first</Text>
                </Pressable>
              </View>
            </View>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

function AppTabs({
  session,
  onSignOut,
  flowAppState,
  setFlowAppState,
  locale,
  onToggleLocale,
}: {
  session: Session
  onSignOut: () => Promise<void>
  flowAppState: FlowAppState
  setFlowAppState: React.Dispatch<React.SetStateAction<FlowAppState>>
  locale: AppLocale
  onToggleLocale: () => void
}) {
  const { account } = useAccountData()
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: "#3BC8C4",
        tabBarInactiveTintColor: "#7A7A7A",
        tabBarStyle: APP_TAB_BAR_STYLE,
        tabBarItemStyle: {
          height: 48,
          alignItems: "center",
          justifyContent: "center",
        },
        tabBarIconStyle: {
          width: 24,
          height: 24,
          marginTop: 0,
          marginBottom: 0,
        },
        tabBarIcon: ({ color, focused }) => {
          const routeName = route.name as keyof TabsParamList
          if (routeName === "Profile") {
            return (
              <View style={styles.realTabIconWrap}>
                <Image
                  source={{ uri: accountAvatarUrl(account) }}
                  style={[styles.profileTabAvatar, focused ? styles.profileTabAvatarActive : null]}
                  resizeMode="cover"
                />
              </View>
            )
          }
          return (
            <View style={styles.realTabIconWrap}>
              <Image
                source={NAV_ICONS[routeName]}
                style={[styles.realTabIcon, { tintColor: color }]}
              />
            </View>
          )
        },
      })}
    >
      <Tab.Screen name="Home">
        {(props) => (
          <HomeScreen
            {...props}
            session={session}
            flowAppState={flowAppState}
            setFlowAppState={setFlowAppState}
            locale={locale}
            onToggleLocale={onToggleLocale}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Search"
        listeners={{
          tabPress: () => {
            setFlowAppState((prev) => ({ ...prev, selectedCategory: null, searchQuery: "" }))
          },
        }}
      >
        {(props) => (
          <SearchTabScreen
            {...props}
            flowAppState={flowAppState}
            setFlowAppState={setFlowAppState}
            locale={locale}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Schedule">
        {(props) => <CalendarTabScreen {...props} flowAppState={flowAppState} />}
      </Tab.Screen>
      <Tab.Screen name="Analytics">
        {(props) => <AnalyticsTabScreen {...props} flowAppState={flowAppState} />}
      </Tab.Screen>
      <Tab.Screen name="Profile">
        {(props) => <ProfileScreen {...props} session={session} onSignOut={onSignOut} flowAppState={flowAppState} />}
      </Tab.Screen>
    </Tab.Navigator>
  )
}

export default function App() {
  const [booting, setBooting] = useState(true)
  const [session, setSession] = useState<Session | null>(null)
  const [flowAppState, setFlowAppState] = useState<FlowAppState>(() => createInitialFlowAppState())
  const [locale, setLocale] = useState<AppLocale>("en")

  useEffect(() => {
    ;(async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY)
        const savedLocale = await AsyncStorage.getItem(LOCALE_KEY)
        if (raw) {
          setSession(JSON.parse(raw) as Session)
        }
        if (savedLocale === "en" || savedLocale === "zh-Hant" || savedLocale === "zh-Hans") {
          setLocale(savedLocale)
        }
      } finally {
        setBooting(false)
      }
    })()
  }, [])

  async function toggleLocale() {
    const next = nextLocale(locale)
    setLocale(next)
    await AsyncStorage.setItem(LOCALE_KEY, next)
  }

  async function selectLocale(next: AppLocale) {
    setLocale(next)
    await AsyncStorage.setItem(LOCALE_KEY, next)
  }

  async function signIn(next: Session) {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next))
    setSession(next)
  }

  async function signOut() {
    await AsyncStorage.removeItem(SESSION_KEY)
    setSession(null)
    setFlowAppState(createInitialFlowAppState())
  }

  if (booting) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator />
      </View>
    )
  }

  return (
    <GestureHandlerRootView style={styles.flex1}>
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        {!session ? (
          <Stack.Navigator
            screenOptions={{ headerShown: false }}
          >
            <Stack.Screen name="AuthLanding" component={AuthLandingScreen} />
            <Stack.Screen name="Login">
              {(props) => <LoginFormScreen {...props} onSignIn={signIn} apiLogin={apiLogin} />}
            </Stack.Screen>
            <Stack.Screen name="RegisterAccountType">
              {(props) => <RegisterAccountTypeScreen {...props} />}
            </Stack.Screen>
            <Stack.Screen
              name="RegisterForm"
              options={{ contentStyle: { backgroundColor: "#D7F4F3" } }}
            >
              {(props) => <RegisterFormScreen {...props} />}
            </Stack.Screen>
            <Stack.Screen name="ForgotPassword">
              {(props) => <ForgotPasswordScreen {...props} />}
            </Stack.Screen>
            <Stack.Screen name="CoachSetup">
              {({ navigation, route }) => (
                <CoachFlow
                  start="register"
                  email={route.params?.email}
                  onExit={() => navigation.goBack()}
                  onSignOut={() => navigation.navigate("AuthLanding")}
                />
              )}
            </Stack.Screen>
          </Stack.Navigator>
        ) : (
          <AccountDataProvider token={session.token} selectedProfileId={flowAppState.selectedStudentId} setFlowAppState={setFlowAppState}>
          <Stack.Navigator
            initialRouteName={session.user.role === "platform_admin" || (session.user.role === "center_admin" && session.portal === "centre") ? "CentreOwnerApp" : session.user.role === "coach" || session.user.role === "center_admin" ? "CoachApp" : "AppTabs"}
            screenOptions={({ navigation, route }) => ({
              headerBackVisible: false,
              headerLeft:
                route.name === "AppTabs"
                  ? undefined
                  : () => (
                      <Pressable onPress={() => navigation.goBack()} style={styles.headerBackIconBtn} hitSlop={10}>
                        <Feather name="chevron-left" size={22} color="#111827" />
                      </Pressable>
                    ),
            })}
          >
            <Stack.Screen name="CentreOwnerApp" options={{ headerShown: false }}>
              {({ navigation }) => <CentreOwnerFlow email={session.user.email} name={session.user.name} onSignOut={signOut} onSupport={(target) => navigation.navigate(target === "password" ? "ChangePasswordApp" : target === "language" ? "LanguageApp" : target === "terms" ? "EnrollmentTermsApp" : "ContactUsApp")} />}
            </Stack.Screen>
            <Stack.Screen name="CoachApp" options={{ headerShown: false }}>
              {({ navigation }) => (
                <CoachFlow
                  start="home"
                  name={session.user.name}
                  email={session.user.email}
                  onSignOut={signOut}
                  onOpenSupport={(target) =>
                    navigation.navigate(
                      target === "password" ? "ChangePasswordApp" : target === "language" ? "LanguageApp" : target === "terms" ? "EnrollmentTermsApp" : "ContactUsApp",
                    )
                  }
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="AppTabs" options={{ headerShown: false }}>
              {() => (
                <AppTabs
                  session={session}
                  onSignOut={signOut}
                  flowAppState={flowAppState}
                  setFlowAppState={setFlowAppState}
                  locale={locale}
                  onToggleLocale={toggleLocale}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="CentreDetailApp" options={{ headerShown: false }}>
              {(props) => (
                <CentreDetailScreen
                  {...props}
                  flowAppState={flowAppState}
                  setFlowAppState={setFlowAppState}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="ReviewApp" options={{ headerShown: false }}>
              {(props) => <ReviewScreen {...props} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="MemberProfileApp" options={{ headerShown: false }}>
              {(props) => <MemberProfileScreen {...props} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="ProgramListApp" options={{ headerShown: false }}>
              {(props) => (
                <ProgramListScreen
                  {...props}
                  flowAppState={flowAppState}
                  setFlowAppState={setFlowAppState}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="ClassOptionApp" options={{ headerShown: false }}>
              {(props) => (
                <ClassOptionScreen
                  {...props}
                  flowAppState={flowAppState}
                  setFlowAppState={setFlowAppState}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="ReservationApp" options={{ headerShown: false }}>
              {(props) => <ReservationAppScreen {...props} session={session} flowAppState={flowAppState} setFlowAppState={setFlowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="ReservationConfirmedApp" options={{ headerShown: false }}>
              {(props) => <ReservationConfirmedScreen {...props} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="SelectChildApp" options={{ headerShown: false }}>
              {(props) => <SelectChildScreen {...props} flowAppState={flowAppState} setFlowAppState={setFlowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="PromoteCodeApp" options={{ headerShown: false }}>
              {(props) => <PromoteCodeScreen {...props} session={session} setFlowAppState={setFlowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="PersonalSettingApp" options={{ headerShown: false }}>
              {(props) => <PersonalSettingScreen {...props} session={session} onSessionChange={signIn} />}
            </Stack.Screen>
            <Stack.Screen name="ChangePasswordApp" options={{ headerShown: false }}>
              {(props) => <ChangePasswordScreen {...props} session={session} />}
            </Stack.Screen>
            <Stack.Screen name="LanguageApp" options={{ headerShown: false }}>
              {(props) => <LanguageScreen {...props} locale={locale} onSelectLocale={selectLocale} />}
            </Stack.Screen>
            <Stack.Screen name="EnrollmentTermsApp" options={{ headerShown: false }}>
              {(props) => <EnrollmentTermsScreen {...props} />}
            </Stack.Screen>
            <Stack.Screen name="ContactUsApp" options={{ headerShown: false }}>
              {(props) => <ContactUsScreen {...props} session={session} />}
            </Stack.Screen>
            <Stack.Screen name="ContactThanksApp" options={{ headerShown: false }}>
              {(props) => <ContactThanksScreen {...props} />}
            </Stack.Screen>
            <Stack.Screen name="ChildProfileApp" options={{ headerShown: false }}>
              {(props) => <ChildProfileScreen {...props} flowAppState={flowAppState} setFlowAppState={setFlowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="ChildDetailsApp" options={{ headerShown: false }}>
              {(props) => <ChildDetailsScreen {...props} session={session} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="AddChildProfileApp" options={{ headerShown: false }}>
              {(props) => <AddChildProfileScreen {...props} session={session} />}
            </Stack.Screen>
            <Stack.Screen name="FavouriteApp" options={{ headerShown: false }}>
              {(props) => <FavouriteScreen {...props} flowAppState={flowAppState} setFlowAppState={setFlowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="TransactionsApp" options={{ headerShown: false }}>
              {(props) => <TransactionsScreen {...props} />}
            </Stack.Screen>
            <Stack.Screen name="TransactionDetailApp" options={{ headerShown: false }}>
              {(props) => <TransactionDetailScreen {...props} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="CompletedClassDetailApp" options={{ headerShown: false }}>
              {(props) => <CompletedClassDetailScreen {...props} token={session.token} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="ScheduleClassDetailApp" options={{ headerShown: false }}>
              {(props) => <ScheduleClassDetailScreen {...props} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="VerificationCodeApp" options={{ headerShown: false }}>
              {(props) => <VerificationCodeScreen {...props} token={session.token} />}
            </Stack.Screen>
            <Stack.Screen name="AttendanceConfirmedApp" options={{ headerShown: false }}>
              {(props) => <AttendanceConfirmedScreen {...props} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="AcademicDashboardApp" options={{ headerShown: false }}>
              {(props) => <AnalyticsDashboardScreen {...props} flowAppState={flowAppState} mode="academic" />}
            </Stack.Screen>
            <Stack.Screen name="ActivityDashboardApp" options={{ headerShown: false }}>
              {(props) => <AnalyticsDashboardScreen {...props} flowAppState={flowAppState} mode="activity" />}
            </Stack.Screen>
            <Stack.Screen name="ActivityLearningPictureApp" options={{ headerShown: false }}>
              {(props) => <ActivityLearningPictureScreen {...props} flowAppState={flowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="AcademicRecordApp" component={AcademicRecordScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ActivityRecordApp" component={ActivityRecordScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ProgramRecordApp" component={ProgramRecordScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ClassRecordApp" component={ClassRecordScreen} options={{ headerShown: false }} />
            <Stack.Screen name="WorkSamplesApp" component={WorkSamplesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="MomentsApp" component={MomentsScreen} options={{ headerShown: false }} />
            <Stack.Screen name="LearningRecordsApp" options={{ title: "Learning Records" }}>
              {(props) => <LearningRecordsAppScreen {...props} flowAppState={flowAppState} setFlowAppState={setFlowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="CompanionApp" options={{ headerShown: false }}>
              {(props) => <LearningCompanionScreen {...props} childName={selectedStudentOf(flowAppState).name} />}
            </Stack.Screen>
            <Stack.Screen name="InboxApp" options={{ headerShown: false }}>
              {(props) => <InboxAppScreen {...props} locale={locale} />}
            </Stack.Screen>
            <Stack.Screen
              name="InboxMessageApp"
              options={{ headerShown: false }}
            >
              {(props) => <InboxMessageAppScreen {...props} locale={locale} />}
            </Stack.Screen>
            <Stack.Screen name="NotificationApp" options={{ headerShown: false }}>
              {(props) => <NotificationAppScreen {...props} locale={locale} />}
            </Stack.Screen>
            <Stack.Screen name="FigmaFlowLibrary" component={FigmaFlowLibraryScreen} options={{ title: "Figma Flow Library" }} />
            <Stack.Screen name="FigmaFlowDetail" component={FigmaFlowDetailScreen} options={{ title: "Flow Detail" }} />
            <Stack.Screen name="FlowRunner">
              {(props) => <FlowRunnerScreen {...props} flowAppState={flowAppState} setFlowAppState={setFlowAppState} />}
            </Stack.Screen>
            <Stack.Screen name="AllFlowsOverview" component={AllFlowsOverviewScreen} options={{ title: "All Flows Overview" }} />
          </Stack.Navigator>
          </AccountDataProvider>
        )}
      </NavigationContainer>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#ffffff" },
  center: { alignItems: "center", justifyContent: "center" },
  authWrap: { flex: 1, paddingHorizontal: 28, paddingVertical: 24, gap: 16, justifyContent: "center" },
  brand: { fontSize: FONT.brand, color: "#0ABAB5", fontWeight: "700", textAlign: "center", marginBottom: 16 },
  heading: { fontSize: FONT.title, fontWeight: "700", color: "#1F2937", textAlign: "center", marginBottom: 8 },
  portalCard: { borderWidth: 2, borderColor: "#C4EFE9", borderRadius: 18, padding: 20, minHeight: 140, justifyContent: "center", backgroundColor: "#F8FFFE" },
  portalCardActive: { borderColor: "#0ABAB5" },
  portalTitle: { fontSize: FONT.heading, fontWeight: "700", color: "#1F2937", textAlign: "center" },
  portalSubtitle: { marginTop: 8, color: "#4B5563", fontSize: FONT.body, textAlign: "center", lineHeight: 20 },
  headerBackIconBtn: { paddingVertical: 2, paddingRight: 8 },
  input: { borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: FONT.headline, backgroundColor: "#fff" },
  error: { color: "#DC2626", fontSize: FONT.secondary, textAlign: "center" },
  primaryButton: { backgroundColor: "#0ABAB5", borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  primaryButtonText: { color: "#fff", fontWeight: "700", fontSize: FONT.headline },
  secondaryButton: { borderWidth: 1, borderColor: "#D7F4F3", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  secondaryButtonText: { color: "#0ABAB5", fontWeight: "600", fontSize: FONT.bodyLg },
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: "#fff" },
  pageContent: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 24, gap: 16 },
  familyPageContent: { paddingHorizontal: 16, gap: 20 },
  familySectionTitle: { fontSize: 22, fontWeight: "600", color: "#000000" },
  notificationPageContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 20 },
  notificationItem: { gap: 4 },
  notificationCategory: {
    fontSize: 12,
    fontWeight: "400",
    color: "#222222",
    letterSpacing: 0.75,
  },
  notificationSenderRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  notificationAvatar: { width: 16, height: 16, borderRadius: 8, backgroundColor: "#E5E7EB" },
  notificationCentre: { flex: 1, fontSize: 12, fontWeight: "400", color: "#222222" },
  notificationNote: { fontSize: 14, fontWeight: "400", color: "#222222", lineHeight: 18 },
  notificationMetaRow: { flexDirection: "row", gap: 10 },
  notificationMeta: { fontSize: 10, fontWeight: "400", color: "#5E5E5E" },
  notificationTextUnread: { fontWeight: "600" },
  notificationDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E6E6E6",
    marginHorizontal: 8,
  },
  inboxPageContent: { paddingTop: 8, paddingBottom: 24 },
  inboxSearchPad: { paddingHorizontal: 16, marginBottom: 16 },
  inboxArchivedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginBottom: 4,
  },
  inboxArchivedIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  inboxArchivedText: {
    flex: 1,
    fontSize: FONT.bodyLg,
    fontWeight: "600",
    color: "#222222",
  },
  inboxArchivedCount: {
    fontSize: FONT.secondary,
    color: "#7A7A7A",
    fontWeight: "500",
  },
  inboxThreadRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    minHeight: 60,
    paddingVertical: 20,
    paddingHorizontal: 16,
    position: "relative",
    backgroundColor: "#fff",
  },
  inboxThreadAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#E5E7EB",
  },
  inboxThreadBody: { flex: 1, gap: 4 },
  inboxThreadTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  inboxThreadCentre: { flex: 1, fontSize: 12, fontWeight: "400", color: "#222222" },
  inboxThreadPreview: { fontSize: 14, fontWeight: "400", color: "#222222" },
  inboxThreadMetaRow: { flexDirection: "row", gap: 10 },
  inboxThreadMeta: { fontSize: 10, color: "#5E5E5E" },
  inboxUnreadText: { fontWeight: "600" },
  inboxDivider: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E5E7EB",
  },
  inboxSwipeActions: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  inboxSwipeBtn: {
    width: 76,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 4,
  },
  inboxSwipePin: { backgroundColor: "#8E8E93" },
  inboxSwipeArchive: { backgroundColor: "#0ABAB5" },
  inboxSwipeDelete: { backgroundColor: "#FF3B30" },
  inboxSwipeBtnText: {
    color: "#fff",
    fontSize: FONT.caption,
    fontWeight: "600",
    textAlign: "center",
  },
  inboxMessageHeader: {
    minHeight: 76,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 10,
    elevation: 7,
    zIndex: 2,
  },
  inboxMessageHeaderCopy: { flex: 1, alignItems: "flex-start", justifyContent: "center" },
  inboxMessageHeaderTitle: { fontSize: 16, lineHeight: 20, fontWeight: "400", color: "#000000" },
  inboxMessageHeaderSpacer: { width: 0, height: 0 },
  inboxResponseTime: { marginTop: 2, paddingLeft: 32, fontSize: 10, color: "#7A7A7A" },
  inboxChatContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 24,
    gap: 14,
  },
  inboxTodayBadge: {
    alignSelf: "center",
    backgroundColor: "#D7F4F3",
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inboxTodayBadgeText: { fontSize: 10, fontWeight: "600", color: "#222222" },
  inboxBubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  inboxBubbleRowMine: { justifyContent: "flex-end" },
  inboxChatAvatarImage: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#E5E7EB" },
  inboxBubbleCol: { width: 268, maxWidth: "74%", gap: 4 },
  inboxBubbleColMine: { alignItems: "flex-end" },
  inboxBubble: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#FFFFFF",
  },
  inboxBubbleCentre: {
    backgroundColor: "#F5F5F5",
    borderBottomLeftRadius: 0,
  },
  inboxBubbleMine: {
    backgroundColor: "#222222",
    borderBottomRightRadius: 0,
  },
  inboxBubbleText: { fontSize: 12, color: "#292929", lineHeight: 18 },
  inboxBubbleTextMine: { color: "#FFFFFF" },
  inboxBubbleTime: { fontSize: 10, color: "#7A7A7A" },
  inboxBubbleTimeMine: { textAlign: "right" },
  inboxComposerWrap: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: "#fff",
    borderTopWidth: 0,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: -4 },
    shadowRadius: 10,
    elevation: 10,
    zIndex: 2,
  },
  inboxComposerInputWrap: {
    flex: 1,
    minHeight: 42,
    maxHeight: 96,
    borderWidth: 1,
    borderColor: "#B0B0B0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fff",
  },
  inboxComposerInput: {
    flex: 1,
    fontSize: 12,
    color: "#222222",
    lineHeight: 16,
    maxHeight: 80,
    paddingTop: 0,
    paddingBottom: 0,
  },
  inboxSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#0ABAB5",
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: { fontSize: FONT.title, fontWeight: "700", color: "#111827" },
  searchPageTitle: { fontSize: 22, fontWeight: "600", color: "#000000" },
  helloText: { fontSize: FONT.headline, fontWeight: "400", color: "#000000" },
  microText: { fontSize: FONT.caption, color: "#6B7280" },
  topHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  topHeaderActions: { flexDirection: "row", gap: 8, alignItems: "center" },
  iconBubble: {
    width: 35,
    height: 35,
    borderRadius: 100,
    backgroundColor: "#EBEBEB",
    alignItems: "center",
    justifyContent: "center",
  },
  card: { borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB", padding: 14, backgroundColor: "#fff" },
  elevatedCard: {
    shadowColor: "#000",
    shadowOpacity: 0.14,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 14,
    elevation: 5,
  },
  cardActive: { borderColor: "#0ABAB5", backgroundColor: "#ECFEFF" },
  cardTitle: { fontSize: FONT.headline, fontWeight: "700", color: "#1F2937", marginBottom: 6 },
  cardMeta: { fontSize: FONT.body, color: "#4B5563", lineHeight: 20 },
  sectionTitle: { fontSize: FONT.headline, fontWeight: "700", color: "#111827", marginBottom: 6 },
  appHeroImage: { width: "100%", height: 108, borderRadius: 12 },
  appCardImage: { width: "100%", height: 96, borderRadius: 10, marginBottom: 10 },
  appCardImageTall: { width: "100%", height: 128, borderRadius: 10, marginBottom: 10 },
  row: { flexDirection: "row", gap: 10 },
  smallCard: { flex: 1, borderRadius: 14, backgroundColor: "#0ABAB5", padding: 16, minHeight: 84, justifyContent: "center" },
  secondaryCard: { backgroundColor: "#14B8A6" },
  smallCardText: { fontSize: FONT.bodyLg, color: "#ffffff", fontWeight: "700" },
  horizontalCardsScroll: { overflow: "visible" },
  horizontalCardsContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingTop: 0,
    paddingBottom: 4,
    paddingRight: 16,
    gap: 12,
  },
  homeWideCardOuter: {
    marginRight: 0,
  },
  homeWideCardShadow: {
    width: 290,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 4,
  },
  homeWideCard: {
    width: "100%",
    borderRadius: 12,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  homeWideCardImage: { width: "100%", height: 152 },
  homeWideCardImageWrap: { width: "100%", height: 152, position: "relative", backgroundColor: "#F3F4F6" },
  homeWideCardBody: { padding: 16, gap: 12, backgroundColor: "#fff", minHeight: 78 },
  homeWideCardTopMeta: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  homeWideCardRating: { fontSize: FONT.body, color: "#222222", fontWeight: "400" },
  senBadge: { borderRadius: 4, borderWidth: 1, borderColor: "#D1D5DB", backgroundColor: "#fff", paddingHorizontal: 6, paddingVertical: 2 },
  senBadgeOnImage: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  heartOnImage: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  senBadgeText: { fontSize: FONT.caption, color: "#222222", fontWeight: "600" },
  homeWideCardTitle: { flex: 1, fontSize: FONT.body, fontWeight: "600", color: "#222222" },
  homeWideCardMeta: { fontSize: FONT.body, color: "#5E5E5E" },
  homeTrendingCard: { width: 290, gap: 10 },
  homeTrendingImage: { width: 290, height: 152, borderRadius: 12, backgroundColor: "#F3F4F6" },
  homeTrendingTitle: { fontSize: FONT.headline, fontWeight: "500", color: "#222222" },
  homeTrendingMeta: { fontSize: FONT.body, fontWeight: "400", color: "#5E5E5E" },
  homeBannerImage: { width: "100%", height: 100, borderRadius: 12 },
  categoryContainer: { paddingVertical: 0, paddingHorizontal: 9 },
  categoriesRow: { flexDirection: "row", gap: 20, justifyContent: "flex-start" },
  categoryIconCard: {
    width: 66,
    height: 66,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DDDDDD",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  categoryIconCardActive: { borderColor: "#0ABAB5", backgroundColor: "#EFFFFE" },
  categoryIconImage: { width: 25, height: 25 },
  categoryPillText: { fontSize: FONT.micro, fontWeight: "600", color: "#222222", textAlign: "center" },
  localePill: {
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#EBEBEB",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  localePillText: { fontSize: FONT.caption, fontWeight: "700", color: "#222222" },
  passportCardShadow: {
    width: "100%",
    borderRadius: 12,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 4,
  },
  passportCard: {
    width: "100%",
    borderRadius: 12,
    backgroundColor: "#fff",
    overflow: "hidden",
    padding: 0,
  },
  passportHeroWrap: {
    width: "100%",
    height: 152,
    position: "relative",
    backgroundColor: "#0ABAB5",
    alignItems: "center",
    justifyContent: "center",
  },
  passportHeroImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  passportHeroZWrap: {
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  passportHeroZ: {
    fontSize: 48,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -1,
  },
  passportBody: {
    padding: 16,
    gap: 12,
    backgroundColor: "#fff",
  },
  passportTitle: { fontSize: FONT.body, fontWeight: "600", color: "#222222" },
  passportDesc: { fontSize: FONT.body, fontWeight: "400", color: "#5E5E5E", lineHeight: 17 },
  tagGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tagCard: { width: "48%", minHeight: 82, borderRadius: 12, backgroundColor: "#EEF7FF", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  tagCardActive: { backgroundColor: "#E0FBF9", borderWidth: 1, borderColor: "#0ABAB5" },
  tagCardImage: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" },
  tagCardOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.15)" },
  tagText: { fontSize: FONT.headerTitle, color: "#0F172A", fontWeight: "600" },
  searchCategoryGrid: { flexDirection: "row", flexWrap: "wrap", columnGap: 31, rowGap: 16 },
  searchCategoryCard: {
    width: 156,
    height: 90,
    borderRadius: 12,
    overflow: "hidden",
    justifyContent: "flex-end",
    padding: 16,
  },
  searchCategoryCardActive: { borderWidth: 2, borderColor: "#111827" },
  searchCategoryImage: {
    position: "absolute",
    right: -8,
    top: -10,
    width: 100,
    height: 100,
    opacity: 0.95,
  },
  searchCategoryText: { fontSize: 16, fontWeight: "500", color: "#FFFFFF", zIndex: 2 },
  searchCategoryTabsScroll: { marginHorizontal: -16, borderBottomWidth: 1, borderBottomColor: "#ECECEC" },
  searchCategoryTabs: { paddingHorizontal: 14, alignItems: "stretch" },
  searchCategoryTab: {
    width: 66,
    minHeight: 62,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    padding: 12,
  },
  searchCategoryTabActive: { borderBottomColor: "#222222" },
  searchCategoryTabText: { fontSize: FONT.micro, fontWeight: "600", color: "#CCCCCC" },
  searchCategoryTabTextActive: { color: "#222222" },
  searchFilterButton: { alignSelf: "flex-start", paddingVertical: 1 },
  searchFilterText: { fontSize: 14, fontWeight: "400", color: "#222222", textDecorationLine: "underline" },
  searchFilterScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  searchFilterPageContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
  searchFilterCloseButton: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: "#EBEBEB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  searchFilterPageTitle: { fontSize: 22, fontWeight: "600", color: "#111111", marginBottom: 16 },
  searchFilterRegion: { borderTopWidth: 1, borderTopColor: "#E6E6E6", paddingTop: 16, paddingBottom: 8, gap: 16 },
  searchFilterSection: { paddingVertical: 16, gap: 16 },
  searchFilterSectionHeadingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  searchFilterSectionTitle: { fontSize: 16, fontWeight: "600", color: "#222222" },
  searchFilterChipRows: { gap: 8 },
  searchFilterChipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  searchFilterChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  searchFilterChip: {
    height: 25,
    borderRadius: 4,
    backgroundColor: "rgba(34,34,34,0.10)",
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.8,
  },
  searchFilterChipSelected: { backgroundColor: "rgba(10,186,181,0.30)" },
  searchFilterChipText: { fontSize: 14, fontWeight: "400", color: "#222222" },
  searchFilterChipTextSelected: { fontWeight: "600", color: "#222222" },
  searchFilterDivider: { height: 1, backgroundColor: "#E6E6E6" },
  searchFilterPriceRow: { flexDirection: "row", gap: 16 },
  searchFilterPriceField: {
    flex: 1,
    height: 69,
    borderWidth: 1,
    borderColor: "#D7D7D7",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: "center",
    gap: 4,
  },
  searchFilterPriceLabel: { fontSize: 12, color: "#777777" },
  searchFilterPriceInputRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  searchFilterCurrency: { fontSize: 16, fontWeight: "600", color: "#222222" },
  searchFilterPriceInput: { flex: 1, padding: 0, fontSize: 16, fontWeight: "600", color: "#222222" },
  searchFilterRatingChip: { flexDirection: "row", gap: 4 },
  searchFilterApplyButton: {
    height: 44,
    borderRadius: 8,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  searchFilterApplyButtonText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF" },
  searchResultsList: { gap: 18 },
  searchResultCard: {
    width: "100%",
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 10,
    elevation: 5,
  },
  searchResultImageWrap: { width: "100%", height: 152, position: "relative", backgroundColor: "#F3F4F6" },
  searchResultImage: { width: "100%", height: "100%" },
  searchResultSenBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  searchResultSenText: { fontSize: FONT.caption, fontWeight: "600", color: "#222222" },
  searchResultHeart: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  searchResultBody: { padding: 16, gap: 12 },
  searchResultTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  searchResultTitle: { flex: 1, fontSize: FONT.body, fontWeight: "600", color: "#222222" },
  searchResultRating: { fontSize: FONT.body, fontWeight: "400", color: "#222222" },
  searchResultMeta: { fontSize: FONT.body, color: "#5E5E5E" },
  searchEmptyState: { alignItems: "center", paddingVertical: 42, gap: 7 },
  searchEmptyTitle: { fontSize: FONT.headline, fontWeight: "700", color: "#343434" },
  searchEmptyText: { fontSize: FONT.secondary, color: "#777777", textAlign: "center" },
  searchBannerBtn: {
    width: 332,
    alignSelf: "center",
    height: 100,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  searchBannerImage: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" },
  searchBannerOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.18)" },
  searchBannerOverlayTeal: { backgroundColor: "rgba(10,186,181,0.35)" },
  searchBannerText: { fontSize: FONT.headline, fontWeight: "500", color: "#FFFFFF", zIndex: 2 },
  searchInputWrap: {
    height: 51,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#B0B0B0",
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontSize: 16, color: "#222222", paddingVertical: 0 },
  centreDetailScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  centreDetailScrollContent: { paddingBottom: 18 },
  centreDetailHeroWrap: { width: "100%", height: 325, position: "relative", backgroundColor: "#E5E7EB" },
  centreDetailHero: { width: "100%", height: "100%" },
  centreDetailRoundButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  centreDetailBackButton: { position: "absolute", top: 14, left: 14 },
  centreDetailHeroActions: { position: "absolute", top: 14, right: 14, flexDirection: "row", gap: 8 },
  centreDetailContent: {
    marginTop: -37,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: -6 },
    shadowRadius: 8,
    elevation: 8,
  },
  centreDetailTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  centreDetailLogoWrap: { width: 36, height: 36, borderRadius: 18, overflow: "hidden", backgroundColor: "#F4AE00" },
  centreDetailLogo: { width: "100%", height: "100%" },
  centreDetailTitle: { flex: 1, fontSize: 22, lineHeight: 26, fontWeight: "600", color: "#000000" },
  centreDetailRatingRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 17 },
  centreDetailRating: { fontSize: 14, fontWeight: "400", color: "#222222" },
  centreDetailReviewSeparator: { fontSize: 14, color: "#222222" },
  centreDetailReviewLink: { fontSize: 14, fontWeight: "400", color: "#222222", textDecorationLine: "underline" },
  centreDetailAddressRow: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 17 },
  centreDetailAddress: { flex: 1, fontSize: 10, fontWeight: "600", color: "#222222" },
  centreDetailDescription: { fontSize: 12, lineHeight: 16, color: "#5E5E5E" },
  centreDetailDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E6E6E6", marginHorizontal: 8 },
  centreDetailSectionTitle: { fontSize: 16, fontWeight: "600", color: "#000000" },
  centreDetailMembersRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  centreDetailMember: { width: 168, gap: 8 },
  centreDetailMemberImage: { width: 168, height: 159, borderRadius: 12, backgroundColor: "#E5E7EB" },
  centreDetailMemberName: { fontSize: 14, fontWeight: "600", color: "#222222" },
  centreDetailMemberRole: { fontSize: 14, fontWeight: "400", color: "#5E5E5E" },
  programListScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  programListHeader: {
    height: 64,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  programListBackButton: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: "#EBEBEB",
    alignItems: "center",
    justifyContent: "center",
  },
  programListHeaderTitle: { fontSize: 16, fontWeight: "400", color: "#000000" },
  programListHeaderSpacer: { width: 35, height: 35 },
  programListContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingTop: 4, paddingBottom: 34, gap: 20 },
  programListCard: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  programListImage: { width: "100%", height: 152, backgroundColor: "#E5E7EB" },
  programListCardBody: { height: 78, paddingHorizontal: 16, paddingVertical: 16, justifyContent: "space-between" },
  programListTitleRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  programListTitle: { flex: 1, fontSize: 14, fontWeight: "600", color: "#222222" },
  programListSchedules: { fontSize: 14, fontWeight: "400", color: "#222222", textDecorationLine: "underline" },
  programListMetaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  programListMeta: { fontSize: 14, color: "#222222" },
  programListPrice: { fontSize: 14, fontWeight: "600", color: "#222222" },
  programListAge: { fontSize: 14, fontWeight: "400", color: "#5E5E5E" },
  figmaDot: { width: 2, height: 2, borderRadius: 1, backgroundColor: "#222222" },
  programListEmpty: { paddingVertical: 40, textAlign: "center", fontSize: FONT.body, lineHeight: 20, color: "#6B6B6B" },
  classOptionScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  classOptionContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingTop: 4, paddingBottom: 34, gap: 20 },
  classOptionHero: { width: "100%", height: 212, borderRadius: 12, backgroundColor: "#E5E7EB" },
  classOptionTitle: { fontSize: 22, fontWeight: "600", color: "#000000", textAlign: "center" },
  classOptionDescription: { fontSize: 12, lineHeight: 16, color: "#5E5E5E", textAlign: "center" },
  classOptionDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E5E5E5", alignSelf: "center", width: "95%" },
  classOptionCard: {
    borderRadius: 12,
    padding: 16,
    gap: 10,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  classOptionScheduleTitle: { flexDirection: "row", alignItems: "center", gap: 4 },
  classOptionScheduleCount: { fontSize: 14, fontWeight: "600", color: "#222222" },
  classOptionScheduleRange: { fontSize: 14, fontWeight: "400", color: "#222222" },
  classOptionAttendeeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  classOptionGoingGroup: { flexDirection: "row", alignItems: "center", gap: 4 },
  classOptionAvatarStack: { flexDirection: "row", width: 72, height: 24 },
  classOptionAvatar: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: "#FFFFFF", backgroundColor: "#E5E7EB" },
  classOptionAvatarOverlap: { marginLeft: -8 },
  classOptionGoingText: { fontSize: 12, fontWeight: "500", color: "#5E5E5E" },
  classOptionSpotsText: { fontSize: 12, fontWeight: "500", color: "#0ABAB5" },
  classOptionMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 17 },
  classOptionMetaText: { flex: 1, fontSize: 10, lineHeight: 14, color: "#5E5E5E" },
  classOptionPriceText: { fontSize: 14, color: "#222222" },
  classOptionPriceOriginal: { fontSize: 14, color: "#222222", textDecorationLine: "line-through" },
  classOptionPrice: { fontSize: 14, fontWeight: "600", color: "#222222" },
  classOptionCardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E5E5E5" },
  classOptionFooterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  classOptionTotalText: { fontSize: 14, fontWeight: "600", color: "#222222" },
  classOptionCoachRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  classOptionCoachAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#E5E7EB" },
  classOptionCoachText: { fontSize: 10, fontWeight: "600", color: "#222222" },
  classOptionDatesRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  classOptionDatesText: { fontSize: 10, fontWeight: "600", color: "#5E5E5E" },
  classOptionLessonList: { width: "100%", gap: 10 },
  classOptionLessonHeading: { fontSize: 14, fontWeight: "600", color: "#222222" },
  classOptionLessonRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  classOptionLessonNumber: { width: 14, fontSize: 18, fontWeight: "600", color: "#000000" },
  classOptionLessonCopy: { gap: 5 },
  classOptionLessonDate: { fontSize: 14, fontWeight: "600", color: "#222222" },
  classOptionLessonTime: { fontSize: 14, fontWeight: "400", color: "#222222" },
  reservationContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingTop: 4, paddingBottom: 36, gap: 20 },
  reservationCard: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  reservationProgramRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  reservationProgramImage: { width: 93, height: 89, borderRadius: 12, backgroundColor: "#E5E7EB" },
  reservationProgramCopy: { flex: 1, gap: 6 },
  reservationProgramTitle: { fontSize: 14, fontWeight: "400", color: "#222222" },
  reservationMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 17 },
  reservationMetaText: { flex: 1, fontSize: 10, lineHeight: 14, color: "#5E5E5E" },
  reservationDatesTitle: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  reservationDateCount: { fontSize: 14, fontWeight: "600", color: "#222222" },
  reservationDateRange: { fontSize: 14, fontWeight: "400", color: "#222222" },
  reservationDatesToggle: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 8 },
  reservationDatesToggleText: { fontSize: 10, fontWeight: "600", color: "#5E5E5E" },
  reservationDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E4E4E4", marginHorizontal: 8 },
  reservationSection: { gap: 16, paddingVertical: 2 },
  reservationSectionTitle: { fontSize: 16, fontWeight: "600", color: "#000000" },
  reservationPersonRow: { flexDirection: "row", alignItems: "center", gap: 20, paddingHorizontal: 16 },
  reservationPersonImage: { width: 50, height: 50, borderRadius: 25, backgroundColor: "#E5E7EB" },
  reservationHostCopy: { flex: 1, gap: 4 },
  reservationPersonName: { fontSize: 14, fontWeight: "600", color: "#222222", lineHeight: 18 },
  reservationBookingName: { flex: 1, fontSize: 14, fontWeight: "600", color: "#222222" },
  reservationPersonMeta: { fontSize: 14, fontWeight: "400", color: "#222222" },
  reservationRating: { flexDirection: "row", alignItems: "center", gap: 4 },
  reservationRatingText: { fontSize: 14, fontWeight: "400", color: "#222222" },
  reservationSwitch: { fontSize: 12, fontWeight: "600", color: "#222222", textDecorationLine: "underline" },
  reservationPayHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  reservationStripe: { fontSize: 14, fontWeight: "600", color: "#222222" },
  reservationStripeWord: { color: "#635BFF", fontWeight: "700", fontSize: 14 },
  reservationPayMethodLabel: { fontSize: 14, color: "#222222" },
  reservationPaymentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16 },
  reservationPaymentIcons: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 },
  reservationPaymentIcon: { width: 23, height: 16, resizeMode: "contain" },
  reservationPromote: { fontSize: 14, fontWeight: "600", color: "#222222", textDecorationLine: "underline" },
  reservationSummaryCard: {
    borderRadius: 12,
    padding: 16,
    gap: 10,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  reservationPriceLine: { fontSize: 22, color: "#222222" },
  reservationPriceOriginal: { fontSize: 22, fontWeight: "400", color: "#222222", textDecorationLine: "line-through" },
  reservationPriceNow: { fontSize: 22, fontWeight: "600", color: "#222222" },
  reservationPriceUnit: { fontSize: 16, fontWeight: "400", color: "#222222" },
  reservationScheduleMeta: { fontSize: 14, color: "#222222" },
  reservationScheduleCount: { fontSize: 14, fontWeight: "600", color: "#222222" },
  reservationAttendeeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  reservationAttendeeAvatar: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: "#FFFFFF", backgroundColor: "#E5E7EB" },
  reservationGoingText: { fontSize: 12, fontWeight: "500", color: "#5E5E5E" },
  reservationSpotsText: { fontSize: 12, fontWeight: "500", color: "#0ABAB5" },
  reservationProtectText: { fontSize: 14, color: "#5E5E5E" },
  reservationProtectName: { fontSize: 14, fontWeight: "700", color: "#222222" },
  reservationReserveButton: {
    width: "100%",
    height: 48,
    borderRadius: 8,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
  },
  reservationReserveButtonText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  reservationBreakdown: { gap: 12, marginTop: 6 },
  reservationBreakdownRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  reservationBreakdownLabel: { fontSize: 16, color: "#222222", textDecorationLine: "underline" },
  reservationBreakdownValue: { fontSize: 16, color: "#222222" },
  reservationDiscountValue: { fontSize: 16, color: "#008A05" },
  reservationCouponRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  reservationCouponCode: { fontSize: 14, fontWeight: "600", color: "#0ABAB5", textDecorationLine: "underline" },
  reservationTotalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E4E4E4",
    paddingTop: 12,
  },
  reservationTotalLabel: { fontSize: 16, fontWeight: "600", color: "#222222" },
  reservationTotalValue: { fontSize: 16, fontWeight: "400", color: "#222222" },
  reservationFinePrint: { fontSize: FONT.secondary, lineHeight: 19, color: "#6B6B6B" },
  reservationFineBrand: { fontSize: FONT.bodyLg, fontWeight: "700", color: "#222222" },
  zCareWord: { fontWeight: "700", color: "#222222" },
  zCareMark: { color: "#0ABAB5" },
  reservationLearnMore: { fontSize: FONT.secondary, color: "#222222", textDecorationLine: "underline" },
  reservationLink: { color: "#2F6BFF", textDecorationLine: "underline" },
  scheduleScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  scheduleContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 30,
    gap: 20,
  },
  scheduleTitle: { fontSize: 22, fontWeight: "600", color: "#000000", alignSelf: "flex-start", width: "100%" },
  scheduleScopeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%" },
  scheduleScopeButton: { flexDirection: "row", alignItems: "center", gap: 15 },
  scheduleScopeAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#E5E7EB" },
  scheduleAvatarCluster: { width: 40, height: 40 },
  scheduleClusterFace: { position: "absolute", width: 23, height: 23, borderRadius: 12, backgroundColor: "#E5E7EB" },
  scheduleScopeText: { fontSize: 18, fontWeight: "600", color: "#222222" },
  scheduleTransactions: { fontSize: FONT.caption, fontWeight: "600", color: "#222222", textDecorationLine: "underline" },
  scheduleScopeMenu: {
    borderRadius: 14,
    paddingVertical: 6,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 14,
    elevation: 5,
  },
  scheduleScopeMenuItem: {
    minHeight: 54,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EEEEEE",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  scheduleScopeMenuAllAvatars: { width: 52, flexDirection: "row", alignItems: "center" },
  scheduleScopeMenuAvatar: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: "#FFFFFF", backgroundColor: "#E5E7EB" },
  scheduleScopeMenuAvatarOverlap: { marginLeft: -18 },
  scheduleScopeMenuSingleAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#E5E7EB" },
  scheduleScopeMenuName: { flex: 1, fontSize: FONT.bodyLg, fontWeight: "600", color: "#333333" },
  scheduleSegment: {
    width: 310,
    alignSelf: "center",
    height: 41,
    borderRadius: 50,
    padding: 4,
    flexDirection: "row",
    backgroundColor: "#EBEBEB",
  },
  scheduleSegmentButton: {
    flex: 1,
    minHeight: 33,
    borderRadius: 500,
    alignItems: "center",
    justifyContent: "center",
  },
  scheduleSegmentButtonActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  scheduleSegmentText: { fontSize: FONT.body, fontWeight: "600", color: "#222222" },
  scheduleCalendarCard: {
    width: "100%",
    borderRadius: 12,
    padding: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  scheduleCalendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  scheduleMonthButton: {
    width: 29,
    height: 29,
    borderWidth: 1,
    borderColor: "#F4F5F7",
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  scheduleMonthTitleWrap: { alignItems: "center" },
  scheduleMonthTitle: { fontSize: 17, fontWeight: "500", color: "#222B45" },
  scheduleMonthYear: { fontSize: 10, fontWeight: "500", color: "#8F9BB3" },
  scheduleWeekRow: { flexDirection: "row", marginBottom: 4 },
  scheduleWeekDay: { width: "14.285%", fontSize: 11, fontWeight: "500", color: "#8F9BB3", textAlign: "center" },
  scheduleCalendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  scheduleDayCell: { width: "14.285%", height: 44, alignItems: "center", justifyContent: "center" },
  scheduleDayNumberWrap: { width: 26, height: 26, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  scheduleDaySelected: { backgroundColor: "#0ABAB5" },
  scheduleDayNumber: { fontSize: 13, fontWeight: "500", color: "#222B45" },
  scheduleDayOutside: { color: "#8F9BB3" },
  scheduleDayNumberSelected: { color: "#FFFFFF", fontWeight: "500" },
  scheduleDayDots: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2, height: 6, marginTop: 1 },
  scheduleDayDot: { width: 4, height: 4, borderRadius: 2, borderWidth: 1, backgroundColor: "transparent" },
  scheduleViewAll: { alignSelf: "flex-end" },
  scheduleViewAllText: { fontSize: 12, fontWeight: "600", color: "#222222", textDecorationLine: "underline" },
  scheduleList: { width: "100%", gap: 16 },
  scheduleCard: {
    width: "100%",
    borderRadius: 12,
    padding: 16,
    gap: 10,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  scheduleCardTimeRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  scheduleCardDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, backgroundColor: "transparent" },
  scheduleCardTime: { fontSize: 12, fontWeight: "400", color: "#222222", letterSpacing: 0.4 },
  scheduleCardMain: { flexDirection: "row", alignItems: "stretch", gap: 10 },
  scheduleCardImage: { width: 93, height: 96, borderRadius: 12, backgroundColor: "#E5E7EB" },
  scheduleCardCopy: { flex: 1, gap: 10 },
  scheduleCardTitle: { fontSize: 14, fontWeight: "600", color: "#222222" },
  scheduleCardLesson: { fontSize: 12, fontWeight: "600", color: "#222222" },
  scheduleCardChildRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  scheduleCardChildAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#E5E7EB" },
  scheduleCardChildName: { fontSize: 10, fontWeight: "600", color: "#222222" },
  scheduleCardCentre: { fontSize: 10, lineHeight: 13, color: "#5E5E5E" },
  transactionsContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 32,
    gap: 16,
  },
  transactionCard: {
    borderRadius: 12,
    padding: 16,
    gap: 10,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  transactionCardPressed: { opacity: 0.72 },
  transactionTitleRow: { minHeight: 20, flexDirection: "row", alignItems: "center", gap: 10 },
  transactionTitle: { flex: 1, fontSize: 14, fontWeight: "600", color: "#222222" },
  transactionCompleted: { fontSize: FONT.caption, fontWeight: "600", color: "#0ABAB5" },
  transactionMainRow: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  transactionImage: { width: 93, minHeight: 89, borderRadius: 12, backgroundColor: "#F3F4F6" },
  transactionCopy: { flex: 1, justifyContent: "space-between", gap: 5 },
  transactionSchedule: { fontSize: 12, fontWeight: "600", color: "#222222" },
  transactionChildRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  transactionChildImage: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#E5E7EB" },
  transactionChildName: { fontSize: 10, fontWeight: "600", color: "#222222" },
  transactionCentreRow: { flexDirection: "row", alignItems: "flex-start", gap: 5 },
  transactionCentre: { flex: 1, fontSize: 10, lineHeight: 13, color: "#5E5E5E" },
  transactionTotal: { fontSize: 14, fontWeight: "600", color: "#222222" },
  transactionDatesSummary: { flexDirection: "row", alignItems: "center", gap: 4 },
  transactionDatesCount: { fontSize: 14, fontWeight: "600", color: "#222222" },
  transactionDatesRange: { fontSize: 14, fontWeight: "400", color: "#222222" },
  transactionTotalLabel: { fontSize: FONT.body, fontWeight: "400", color: "#555555" },
  transactionDetailContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingBottom: 34,
    gap: 18,
  },
  transactionDetailProgramCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.09,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 13,
    elevation: 4,
  },
  transactionDetailProgramImage: { width: 104, height: 104, borderRadius: 10, backgroundColor: "#E5E7EB" },
  transactionDetailProgramCopy: { flex: 1, gap: 9 },
  transactionDetailProgramTitle: { fontSize: FONT.bodyLg, fontWeight: "500", color: "#222222" },
  transactionDetailSection: { gap: 16 },
  transactionDetailSectionTitle: { fontSize: FONT.headline, fontWeight: "700", color: "#222222" },
  transactionDetailPersonRow: { flexDirection: "row", alignItems: "center", gap: 13 },
  transactionDetailAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#E5E7EB" },
  transactionDetailPersonCopy: { flex: 1, gap: 3 },
  transactionDetailPersonName: { fontSize: FONT.bodyLg, fontWeight: "600", color: "#222222" },
  transactionDetailPersonNameFill: { flex: 1, fontSize: FONT.bodyLg, lineHeight: 19, fontWeight: "600", color: "#222222" },
  transactionDetailPersonRole: { fontSize: FONT.body, color: "#777777" },
  transactionDetailDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E2E2E2" },
  transactionDetailCard: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 18,
    gap: 13,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 3,
  },
  transactionDetailDatesHeader: { gap: 9 },
  transactionDetailScheduleTitle: { fontSize: FONT.bodyLg, fontWeight: "500", color: "#222222" },
  transactionDetailDatesToggle: { alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 5 },
  transactionDetailDatesToggleText: { fontSize: FONT.micro, color: "#777777" },
  transactionDetailLessonList: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#E2E2E2", paddingTop: 12, gap: 9 },
  transactionDetailLessonHeading: { fontSize: FONT.body, fontWeight: "600", color: "#555555" },
  transactionProtection: { fontSize: FONT.body, color: "#777777" },
  transactionProtectionBrand: { fontSize: FONT.heading, fontWeight: "700", color: "#222222" },
  transactionPaymentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  transactionPaymentLabel: { fontSize: FONT.body, color: "#333333", textDecorationLine: "underline" },
  transactionPaymentValue: { fontSize: FONT.body, color: "#333333" },
  transactionPaymentDiscount: { fontSize: FONT.body, color: "#009B2A" },
  transactionLoyalty: { fontSize: FONT.caption, fontWeight: "600", color: "#0ABAB5" },
  transactionPaymentDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#D5D5D5", marginVertical: 2 },
  transactionPaymentTotal: { fontSize: FONT.bodyLg, fontWeight: "700", color: "#333333" },
  completedClassContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 34,
    gap: 18,
  },
  completedRatingSection: { alignItems: "center", gap: 10, paddingHorizontal: 8 },
  completedRatingTitle: { fontSize: FONT.body, fontWeight: "700", color: "#333333" },
  completedRatingHint: { fontSize: FONT.caption, color: "#555555", textAlign: "center" },
  completedStarsRow: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingVertical: 4 },
  completedReviewInput: {
    width: "100%",
    minHeight: 108,
    borderWidth: 1,
    borderColor: "#BEBEBE",
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingTop: 13,
    paddingBottom: 13,
    fontSize: FONT.body,
    color: "#222222",
    backgroundColor: "#FFFFFF",
  },
  completedRateButton: {
    width: "100%",
    minHeight: 46,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2A2A2A",
  },
  rateModalRoot: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(34,34,34,0.5)" },
  rateModalBackdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  rateModalSheet: { maxHeight: "88%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 12 },
  rateModalContent: { gap: 16, paddingBottom: 12 },
  rateModalTitle: { fontSize: 16, fontWeight: "600", color: "#000000" },
  rateModalHint: { fontSize: 12, color: "#222222" },
  classDetailContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingBottom: 30,
    gap: 20,
  },
  classDetailProgramCard: {
    borderRadius: 12,
    padding: 16,
    gap: 10,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  classDetailTime: { fontSize: 12, color: "#222222", letterSpacing: 0.4 },
  classDetailProgramRow: { flexDirection: "row", alignItems: "stretch", gap: 10 },
  classDetailProgramImage: { width: 93, minHeight: 96, borderRadius: 12, backgroundColor: "#E5E7EB" },
  classDetailProgramCopy: { flex: 1, gap: 10 },
  classDetailProgramTitle: { fontSize: 14, fontWeight: "600", color: "#222222" },
  classDetailLesson: { fontSize: 12, fontWeight: "600", color: "#222222" },
  classDetailVerification: { gap: 20, paddingHorizontal: 16 },
  classDetailVerificationHint: { fontSize: 12, fontWeight: "400", color: "#222222", textAlign: "center" },
  classDetailVerificationHintStrong: { fontSize: 12, fontWeight: "600", color: "#222222" },
  classDetailVerificationButton: {
    height: 48,
    borderRadius: 8,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
  },
  classDetailVerificationText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  classDetailSection: { gap: 16 },
  classDetailSectionTitle: { fontSize: 16, fontWeight: "600", color: "#000000" },
  classDetailPersonRow: { flexDirection: "row", alignItems: "center", gap: 20, paddingHorizontal: 16 },
  classDetailAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: "#E5E7EB" },
  classDetailPersonCopy: { flex: 1, gap: 4 },
  classDetailPersonName: { fontSize: 14, lineHeight: 18, fontWeight: "600", color: "#222222" },
  classDetailPersonNameFill: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: "600", color: "#222222" },
  classDetailPersonRole: { fontSize: 14, color: "#222222" },
  classDetailFinePrint: { fontSize: FONT.caption, lineHeight: 18, color: "#6B6B6B" },
  classDetailBottomNav: {
    height: 82,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
    paddingTop: 12,
    paddingBottom: 22,
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFFFFF",
  },
  verificationContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 30,
    gap: 18,
  },
  verificationProgramCard: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 9,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 13,
    elevation: 3,
  },
  verificationProgramImage: { width: 92, height: 92, borderRadius: 9, backgroundColor: "#E5E7EB" },
  verificationReady: { alignItems: "center", gap: 6, paddingVertical: 2 },
  verificationReadyTitle: { fontSize: FONT.body, color: "#444444" },
  verificationReadyText: { fontSize: FONT.caption, color: "#666666", textAlign: "center" },
  verificationSectionTitle: { fontSize: FONT.headline, fontWeight: "700", color: "#222222" },
  verificationCodeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", gap: 12 },
  verificationCodeBox: {
    flex: 1,
    maxWidth: 64,
    height: 42,
    borderWidth: 1,
    borderColor: "#333333",
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  verificationCodeDigit: { fontSize: FONT.body, color: "#333333" },
  verificationQr: {
    width: 161,
    height: 161,
    padding: 7,
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#FFFFFF",
  },
  verificationQrCell: { width: 7, height: 7, backgroundColor: "#FFFFFF" },
  verificationQrCellFilled: { backgroundColor: "#000000" },
  attendanceContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 52,
    gap: 16,
  },
  attendanceTitle: { fontSize: 22, lineHeight: 28, fontWeight: "600", color: "#000000", textAlign: "center" },
  attendanceFeedback: { fontSize: 12, lineHeight: 16, color: "#5E5E5E", textAlign: "center" },
  attendanceProgramImage: { width: 93, minHeight: 96, borderRadius: 12, backgroundColor: "#E5E7EB" },
  attendanceFooter: { gap: 10, marginTop: 8 },
  profileScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  profileContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 30,
    gap: 20,
  },
  profileTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  profilePageTitle: { fontSize: 22, fontWeight: "600", color: "#000000" },
  profileTitleActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  profileRoundAction: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: "#EBEBEB",
    alignItems: "center",
    justifyContent: "center",
  },
  profileSummaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    padding: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 3,
  },
  profileIdentity: { width: 126, alignItems: "center" },
  profileMainAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: "#E5E7EB" },
  profileAvatarEdit: {
    position: "absolute",
    right: -2,
    bottom: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#0ABAB5",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarEditLine: {
    width: 13,
    height: 1.5,
    marginTop: -2,
    borderRadius: 1,
    backgroundColor: "#FFFFFF",
  },
  profileMainName: { marginTop: 5, fontSize: FONT.headline, fontWeight: "600", color: "#000000" },
  profileLocation: { marginTop: 5, fontSize: FONT.micro, fontWeight: "400", color: "#5E5E5E" },
  profileStats: { flex: 1 },
  profileStat: { paddingVertical: 4, gap: 4 },
  profileStatValue: { fontSize: FONT.headline, fontWeight: "600", color: "#222222" },
  profileStatLabel: { fontSize: FONT.micro, fontWeight: "600", color: "#222222" },
  profileStatDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E4E4E4" },
  profileFeatureRow: { flexDirection: "row", gap: 20 },
  profileFeatureCard: {
    flex: 1,
    height: 162,
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 3,
  },
  profileFeatureIcon: { flex: 1, alignItems: "center", justifyContent: "center" },
  profileFeatureImage: { width: 105, height: 105 },
  profileFeatureTitle: { fontSize: FONT.headline, fontWeight: "600", color: "#222222" },
  profileSettingsTitle: { fontSize: FONT.headline, fontWeight: "600", color: "#222222" },
  profileSettingsList: { marginTop: -6 },
  profileSettingRow: {
    minHeight: 42,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E4E4E4",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  profileSettingIconWell: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F4F4F4",
    alignItems: "center",
    justifyContent: "center",
  },
  profileSettingLabelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  profileSettingLabel: { fontSize: FONT.body, fontWeight: "400", color: "#222222" },
  profileDeleteButton: { alignSelf: "stretch", marginTop: -4 },
  profileDeleteText: { fontSize: FONT.caption, fontWeight: "400", color: "#5E5E5E", textAlign: "center" },
  profileLogoutButton: {
    width: 200,
    height: 44,
    borderRadius: 8,
    backgroundColor: "#222222",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  profileLogoutText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  profileFlowHeader: {
    height: 66,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  profileFlowHeaderTitle: { fontSize: FONT.headerTitle, fontWeight: "500", color: "#111111" },
  personalSettingContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 18,
  },
  personalAvatarWrap: { alignSelf: "center", marginTop: 4, marginBottom: 16, width: 100, height: 100 },
  personalAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: "#E5E7EB" },
  personalField: {
    minHeight: 69,
    borderWidth: 1,
    borderColor: "#B0B0B0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: "center",
    gap: 4,
  },
  personalFieldLabel: { fontSize: 12, color: "#717171" },
  personalFieldInput: { flex: 1, paddingVertical: 0, fontSize: 16, color: "#222222" },
  personalVerifiedRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  personalVerifiedInput: { flex: 1, paddingVertical: 0, fontSize: 16, color: "#222222" },
  personalVerifyLink: { fontSize: 12, fontWeight: "600", color: "#222222", textDecorationLine: "underline" },
  personalPhoneField: {
    minHeight: 69,
    borderWidth: 1,
    borderColor: "#B0B0B0",
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "stretch",
  },
  personalCountryField: { width: 106, paddingHorizontal: 14, paddingVertical: 10, justifyContent: "center", gap: 5 },
  personalCountryValueRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  personalFieldValue: { fontSize: FONT.headline, color: "#333333" },
  personalPhoneDivider: { width: StyleSheet.hairlineWidth, backgroundColor: "#BEBEBE" },
  personalPhoneInputWrap: { flex: 1, paddingHorizontal: 14, paddingVertical: 10, justifyContent: "center" },
  personalPhoneInput: { paddingVertical: 3, fontSize: FONT.headline, color: "#333333" },
  profileFlowPrimaryButton: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: "#2A2A2A",
    alignItems: "center",
    justifyContent: "center",
  },
  profileFlowPrimaryButtonDisabled: { opacity: 0.72 },
  profileFlowPrimaryText: { fontSize: FONT.body, fontWeight: "600", color: "#FFFFFF" },
  changePasswordContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 40,
    gap: 18,
  },
  passwordField: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: "#B0B0B0",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: "#222222",
    backgroundColor: "#FFFFFF",
  },
  languageContent: {
    width: "100%",
    maxWidth: 520,
    flex: 1,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 118,
  },
  languageChooser: { gap: 12 },
  languagePrompt: { marginBottom: 10, fontSize: FONT.headline, lineHeight: 21, fontWeight: "500", color: "#222222", textAlign: "center" },
  languageOption: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: "#E2E2E2",
    borderRadius: 7,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFFFF",
  },
  languageFlag: { fontSize: FONT.heading },
  languageLabel: { flex: 1, fontSize: FONT.body, color: "#333333" },
  languageSaveButton: {
    minHeight: 48,
    marginTop: 42,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2A2A2A",
  },
  enrollmentTermsContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 14,
  },
  enrollmentTermsHeading: { fontSize: FONT.bodyLg, fontWeight: "700", color: "#222222" },
  enrollmentTermsSection: { gap: 5 },
  enrollmentTermsSectionTitle: { fontSize: FONT.body, fontWeight: "700", color: "#222222" },
  enrollmentTermsBody: { fontSize: FONT.caption, lineHeight: 17, color: "#444444" },
  contactContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 34,
    gap: 14,
  },
  contactIntro: { marginBottom: 4, fontSize: FONT.bodyLg, fontWeight: "500", color: "#222222" },
  contactInput: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: "#BEBEBE",
    borderRadius: 7,
    paddingHorizontal: 13,
    fontSize: FONT.body,
    color: "#222222",
    backgroundColor: "#FFFFFF",
  },
  contactThoughtsInput: {
    minHeight: 126,
    borderWidth: 1,
    borderColor: "#BEBEBE",
    borderRadius: 7,
    paddingHorizontal: 13,
    paddingTop: 13,
    paddingBottom: 13,
    fontSize: FONT.body,
    color: "#222222",
    backgroundColor: "#FFFFFF",
  },
  contactSubmitButton: {
    minHeight: 48,
    marginTop: 50,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2A2A2A",
  },
  contactDetails: { marginTop: 22, gap: 10 },
  contactDetailRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  contactDetailIcon: {
    width: 28,
    height: 28,
    borderWidth: 1,
    borderColor: "#777777",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  contactDetailText: { fontSize: FONT.caption, color: "#555555" },
  contactThanksContent: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingBottom: 80 },
  contactThanksAccent: { fontSize: FONT.headline, fontWeight: "700", color: "#0ABAB5" },
  contactThanksTitle: { marginTop: 10, fontSize: FONT.heading, fontWeight: "700", color: "#222222", textAlign: "center" },
  contactThanksText: { marginTop: 7, fontSize: FONT.caption, color: "#A0A0A0", textAlign: "center" },
  contactThanksClose: { marginTop: 18, flexDirection: "row", alignItems: "center", gap: 2 },
  contactThanksCloseText: { fontSize: FONT.caption, color: "#777777", textDecorationLine: "underline" },
  childProfileContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 20,
  },
  childProfileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderRadius: 12,
    padding: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  childProfileIdentity: { width: 116, alignItems: "center", gap: 8 },
  childProfileAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: "#E5E7EB" },
  childProfileName: { fontSize: 16, fontWeight: "600", color: "#000000", textAlign: "center" },
  childProfileStats: { flex: 1, gap: 8 },
  childProfileYearValue: { fontSize: 16, fontWeight: "600", color: "#222222" },
  childProfileYearLabel: { fontSize: 10, fontWeight: "600", color: "#222222" },
  childProfileMetaText: { fontSize: 10, color: "#5E5E5E" },
  childProfilePrompt: { fontSize: 12, lineHeight: 16, color: "#5E5E5E", textAlign: "center" },
  childDetailsContent: {
    width: "100%",
    maxWidth: 520,
    flexGrow: 1,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 34,
    paddingBottom: 24,
    gap: 18,
  },
  childDetailsAvatarWrap: { alignSelf: "center", marginBottom: 22, width: 100, height: 100 },
  childDetailsAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: "#E5E7EB" },
  childDetailsSchoolTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  childDetailsSchoolTitle: { fontSize: FONT.heading, fontWeight: "700", color: "#222222" },
  childDetailsConnected: { fontSize: 16, fontWeight: "600", color: "#8A8A8A" },
  childDetailsConnectedOn: { color: "#0ABAB5" },
  childDetailsSchoolRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14 },
  childDetailsSchoolLogo: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#E5E7EB" },
  childDetailsSchoolName: { flex: 1, fontSize: FONT.body, lineHeight: 18, fontWeight: "600", color: "#333333" },
  childDetailsEdit: { fontSize: FONT.body, color: "#222222", textDecorationLine: "underline" },
  childDetailsDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 10, backgroundColor: "#E4E4E4" },
  childDetailsSectionTitle: { fontSize: FONT.headline, fontWeight: "700", color: "#222222" },
  childDetailsToggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  childDetailsToggleLabel: { fontSize: FONT.body, color: "#333333" },
  childDetailsToggle: {
    width: 42,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 3,
    justifyContent: "center",
    backgroundColor: "#D7D7D7",
  },
  childDetailsToggleOn: { backgroundColor: "#0ABAB5" },
  childDetailsToggleThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#FFFFFF" },
  childDetailsToggleThumbOn: { alignSelf: "flex-end", alignItems: "center", justifyContent: "center" },
  childDetailsFooter: { marginTop: "auto", paddingTop: 44, gap: 8 },
  childDetailsDeleteButton: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  childDetailsDelete: { fontSize: FONT.caption, color: "#777777", textAlign: "center", textDecorationLine: "underline" },
  childWarningRoot: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  childWarningBackdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.43)" },
  childWarningCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 18,
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
  },
  childWarningAvatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: "#E5E7EB" },
  childWarningName: { fontSize: FONT.headline, fontWeight: "600", color: "#222222" },
  childWarningText: { fontSize: FONT.caption, lineHeight: 17, color: "#333333", textAlign: "center" },
  childWarningTextBold: { fontWeight: "700" },
  childWarningActions: { width: "100%", flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  childWarningDeleteButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F3F3",
  },
  childWarningDelete: { fontSize: FONT.body, fontWeight: "600", color: "#C0392B" },
  childWarningBack: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2A2A2A",
  },
  childWarningBackText: { fontSize: FONT.body, fontWeight: "600", color: "#FFFFFF" },
  addChildContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 36,
    gap: 16,
  },
  addChildAvatar: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E5E5E5",
    marginBottom: 8,
  },
  addChildAvatarImage: { width: 82, height: 82, borderRadius: 41 },
  addChildBirthdayField: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: "#B0B0B0", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 16 },
  addChildBirthdayLabel: { fontSize: 12, fontWeight: "400", color: "#717171" },
  addChildBirthdayInput: {
    minHeight: 22,
    padding: 0,
    fontSize: 16,
    color: "#222222",
  },
  addChildBirthdayHint: { fontSize: FONT.caption, color: "#8A8A8A", paddingHorizontal: 4 },
  addChildField: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: "#B0B0B0",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: "#222222",
    backgroundColor: "#FFFFFF",
  },
  addChildPhoneInput: { flex: 1, paddingHorizontal: 14, fontSize: FONT.bodyLg, color: "#222222" },
  addChildSchoolRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  addChildSchoolLogo: { width: 50, height: 50, borderRadius: 25, backgroundColor: "#E0E0E0" },
  addChildSchoolText: { flex: 1, fontSize: 14, fontWeight: "600", color: "#222222" },
  addChildBirthdayCopy: { flex: 1, gap: 4 },
  favouriteContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 30,
    gap: 16,
  },
  favouriteFilter: { fontSize: FONT.body, color: "#222222", textDecorationLine: "underline" },
  favouriteCard: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  favouriteImageWrap: { height: 152, position: "relative" },
  favouriteImage: { width: "100%", height: "100%", backgroundColor: "#E5E7EB" },
  favouriteSenBadge: {
    position: "absolute",
    top: 16,
    left: 16,
    height: 25,
    borderRadius: 4,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: "rgba(255,255,255,0.9)",
  },
  favouriteSenText: { fontSize: 14, fontWeight: "600", color: "#222222" },
  favouriteHeart: { position: "absolute", top: 16, right: 16 },
  favouriteCardBody: { height: 78, padding: 16, justifyContent: "space-between" },
  favouriteTitleRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  favouriteCardTitle: { flex: 1, fontSize: 14, fontWeight: "600", color: "#222222" },
  favouriteRatingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  favouriteRating: { fontSize: 14, color: "#222222" },
  favouriteMetaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  favouriteMeta: { fontSize: 14, color: "#222222" },
  favouritePrice: { fontSize: 14, fontWeight: "600", color: "#222222" },
  favouriteLocation: { fontSize: 14, color: "#5E5E5E" },
  favouriteBottomNav: {
    height: 82,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
    paddingTop: 12,
    paddingBottom: 22,
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFFFFF",
  },
  favouriteBottomNavItem: { flex: 1, height: "100%", alignItems: "center", justifyContent: "center" },
  confirmedScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  confirmedContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 22,
    gap: 18,
  },
  confirmedCloseButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F1F2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmedDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E4E4E4" },
  confirmedTitle: { fontSize: FONT.heading, lineHeight: 25, fontWeight: "700", color: "#111111" },
  confirmedProgramCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.09,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 13,
    elevation: 4,
  },
  confirmedProgramImage: { width: 86, height: 86, borderRadius: 10, backgroundColor: "#E5E7EB" },
  confirmedProgramCopy: { flex: 1, gap: 7 },
  confirmedProgramTitle: { fontSize: FONT.headline, fontWeight: "500", color: "#222222" },
  confirmedMetaRow: { flexDirection: "row", alignItems: "flex-start", gap: 7 },
  confirmedMetaText: { flex: 1, fontSize: FONT.caption, lineHeight: 17, color: "#777777" },
  confirmedSection: { gap: 16 },
  confirmedSectionTitle: { fontSize: FONT.headline, fontWeight: "700", color: "#222222" },
  confirmedPersonRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  confirmedAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#E5E7EB" },
  confirmedPersonCopy: { flex: 1, gap: 3 },
  confirmedPersonName: { fontSize: FONT.bodyLg, lineHeight: 19, fontWeight: "600", color: "#222222" },
  confirmedPersonNameFill: { flex: 1, fontSize: FONT.bodyLg, lineHeight: 19, fontWeight: "600", color: "#222222" },
  confirmedPersonRole: { fontSize: FONT.body, color: "#7A7A7A" },
  confirmedRating: { flexDirection: "row", alignItems: "center", gap: 4 },
  confirmedRatingText: { fontSize: FONT.body, color: "#222222" },
  confirmedPaymentRow: { flexDirection: "row", alignItems: "center", gap: 24 },
  confirmedPaymentLabel: { fontSize: FONT.headline, fontWeight: "600", color: "#333333" },
  confirmedPaymentValue: { fontSize: FONT.headline, color: "#333333" },
  confirmedFooter: { gap: 12, marginTop: 2 },
  confirmedPrompt: { fontSize: FONT.caption, color: "#777777", textAlign: "center" },
  confirmedTimetableButton: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: "#2A2A2A",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmedTimetableButtonText: { fontSize: FONT.body, fontWeight: "600", color: "#FFFFFF" },
  childSelectContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 36, gap: 20 },
  childCard: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  childCardSelected: { borderWidth: 1, borderColor: "#0ABAB5" },
  childCardRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  childCardIdentity: { width: 116, alignItems: "center", gap: 8 },
  childCardAvatar: { width: 100, height: 100, borderRadius: 50, overflow: "hidden", backgroundColor: "#E5E7EB" },
  childCardAvatarImage: { width: "100%", height: "100%" },
  childCardName: { fontSize: 16, fontWeight: "600", color: "#000000", textAlign: "center" },
  childCardStats: { flex: 1, gap: 8 },
  childCardYearValue: { fontSize: 16, fontWeight: "600", color: "#222222" },
  childCardYearLabel: { fontSize: 10, fontWeight: "600", color: "#222222" },
  childCardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: "#E4E4E4", marginVertical: 4 },
  childLevelBadge: { alignSelf: "flex-start", borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: "#D7F4F3", opacity: 0.8 },
  childLevelBeginner: { backgroundColor: "#D7F4F3" },
  childLevelAchiever: { backgroundColor: "#D7F4F3" },
  childLevelText: { fontSize: 10, fontWeight: "600", color: "#222222" },
  childLevelBeginnerText: { color: "#222222" },
  childLevelAchieverText: { color: "#222222" },
  childSchoolRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  childSchoolName: { fontSize: 10, fontWeight: "600", color: "#222222" },
  childSchoolMark: { color: "#0ABAB5", fontWeight: "600" },
  childSchoolStatus: { fontSize: 10, fontWeight: "600" },
  childSchoolConnected: { color: "#0ABAB5" },
  childSchoolMuted: { color: "#5E5E5E" },
  childCardMetaRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  childCardMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  childCardMetaText: { fontSize: 10, fontWeight: "400", color: "#5E5E5E" },
  promoteContent: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 36, gap: 16 },
  promoteInput: {
    minHeight: 51,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#B0B0B0",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 12,
  },
  promoteInputField: { flex: 1, fontSize: 16, color: "#222222", paddingVertical: 12 },
  promoteRedeem: { fontSize: 12, fontWeight: "600", color: "#222222", textDecorationLine: "underline" },
  promoteCard: {
    borderRadius: 12,
    padding: 16,
    gap: 8,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  promoteCardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  promoteOfferRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  promoteTicketIcon: { width: 18, height: 18, borderRadius: 4, backgroundColor: "#0ABAB5", alignItems: "center", justifyContent: "center" },
  promoteOffer: { fontSize: 16, fontWeight: "600", color: "#222222" },
  promoteExpiry: { fontSize: 10, color: "#5E5E5E" },
  promoteCardBody: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
  promoteCardCopy: { flex: 1, gap: 4 },
  promoteSpend: { fontSize: 12, lineHeight: 16, color: "#5E5E5E" },
  promoteCentresRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  promoteCentres: { fontSize: 10, fontWeight: "600", color: "#5E5E5E" },
  promoteUseButton: {
    width: 94,
    height: 23,
    borderRadius: 4,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.8,
  },
  promoteUseText: { fontSize: 12, fontWeight: "600", color: "#FFFFFF" },
  promoteSheetRoot: { flex: 1, justifyContent: "flex-end" },
  promoteSheetBackdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.45)" },
  promoteSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 10,
  },
  promoteSheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  promoteSheetTitle: { marginTop: 6, fontSize: FONT.heading, fontWeight: "700", color: "#222222" },
  promoteSheetMeta: { fontSize: FONT.body, color: "#666666" },
  promoteTerms: { gap: 10, marginTop: 8, marginBottom: 8 },
  promoteTermRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  promoteTermBullet: { fontSize: FONT.body, lineHeight: 20, color: "#444444" },
  promoteTermText: { flex: 1, fontSize: FONT.body, lineHeight: 20, color: "#444444" },
  classOptionReserveButton: {
    width: 200,
    height: 48,
    borderRadius: 8,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  classOptionReserveButtonText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  reviewScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  reviewHeader: {
    height: 64,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewBackButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F1F2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  reviewHeaderTitle: { fontSize: FONT.headerTitle, fontWeight: "600", color: "#222222" },
  reviewHeaderSpacer: { width: 40, height: 40 },
  reviewContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 34, gap: 20 },
  reviewCard: {
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    padding: 16,
    gap: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  reviewCardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  reviewAuthorGroup: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  reviewAuthorRow: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  reviewAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#E5E7EB" },
  reviewAuthor: { fontSize: 12, fontWeight: "500", color: "#5E5E5E" },
  reviewScoreRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  reviewScore: { marginLeft: 2, fontSize: 14, color: "#222222" },
  reviewDate: { fontSize: 10, color: "#5E5E5E" },
  reviewBody: { fontSize: 12, lineHeight: 16, color: "#5E5E5E" },
  memberProfileScreen: { flex: 1, backgroundColor: "#FFFFFF" },
  memberProfileHeader: {
    height: 58,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  memberProfileBackButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F1F2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  memberProfileHeaderTitle: { fontSize: FONT.headerTitle, fontWeight: "600", color: "#222222" },
  memberProfileHeaderSpacer: { width: 34, height: 34 },
  memberProfileContent: { paddingHorizontal: 16, paddingBottom: 44, gap: 18 },
  memberProfileSummaryCard: {
    borderRadius: 12,
    padding: 16,
    gap: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  memberProfileIdentityRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  memberProfilePhotoCol: { width: 116, alignItems: "center", gap: 5 },
  memberProfileAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: "#E5E7EB" },
  memberProfileIdentityCopy: { flex: 1, gap: 4 },
  memberProfileName: { fontSize: 16, fontWeight: "600", color: "#000000", textAlign: "center" },
  memberProfileYear: { fontSize: 16, fontWeight: "600", color: "#222222" },
  memberProfileYearLabel: { fontSize: 10, fontWeight: "600", color: "#222222" },
  memberProfileRule: { height: StyleSheet.hairlineWidth, backgroundColor: "#E6E6E6", marginVertical: 4 },
  memberProfileCentre: { fontSize: 10, color: "#5E5E5E" },
  memberProfileBio: { fontSize: 12, lineHeight: 16, color: "#5E5E5E" },
  memberProfileSection: { fontSize: 16, fontWeight: "600", color: "#000000" },
  memberProfileSkill: { fontSize: 12, fontWeight: "700", color: "#000000" },
  memberProfileDetail: { fontSize: 12, lineHeight: 16, color: "#222222" },
  memberProfileMuted: { fontSize: 12, lineHeight: 16, color: "#5E5E5E" },
  memberProfileAccreditation: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  memberProfileYearText: { fontSize: 14, fontWeight: "700", color: "#000000" },
  memberProfileAccreditationCopy: { flex: 1, gap: 5 },
  memberProfileSkillBlock: { gap: 5, paddingHorizontal: 16 },
  memberProfileSectionTitle: {
    fontSize: FONT.headline,
    fontWeight: "700",
    color: "#222222",
    paddingBottom: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#DDDDDD",
  },
  memberProfileSkillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 14 },
  memberProfileSkillChip: { minWidth: 60, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 4, backgroundColor: "#CFF3F1", alignItems: "center" },
  memberProfileSkillText: { fontSize: FONT.caption, fontWeight: "600", color: "#3F5756" },
  memberProfileTimelineCard: {
    borderRadius: 8,
    padding: 16,
    gap: 14,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 9,
    elevation: 3,
  },
  memberProfileTimelineGroup: { gap: 7 },
  memberProfileTimelineYear: { fontSize: FONT.body, fontWeight: "700", color: "#222222" },
  memberProfileTimelineRail: { marginLeft: 12, paddingLeft: 18, borderLeftWidth: 1, borderLeftColor: "#A6A6A6", gap: 12 },
  memberProfileTimelineEntry: { position: "relative", gap: 3 },
  memberProfileTimelineDot: { position: "absolute", left: -21, top: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: "#777777" },
  memberProfileTimelineRole: { fontSize: FONT.secondary, fontWeight: "700", color: "#222222" },
  memberProfileTimelineDetail: { fontSize: FONT.caption, color: "#444444" },
  memberProfileTimelineMeta: { fontSize: FONT.caption, lineHeight: 15, color: "#6B6B6B" },
  memberProfileExperienceGroup: { gap: 5 },
  memberProfileExperienceCopy: { marginLeft: 28, gap: 3 },
  memberProfileDisclaimer: { marginHorizontal: 16, fontSize: FONT.caption, lineHeight: 16, color: "#5E5E5E" },
  centreDetailServices: { gap: 14 },
  centreDetailServiceRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  centreDetailServiceCopy: { flex: 1, gap: 2 },
  centreDetailServiceTitle: { fontSize: FONT.body, fontWeight: "700", color: "#222222" },
  centreDetailServiceDescription: { fontSize: FONT.caption, lineHeight: 17, color: "#5E6775" },
  centreDetailMap: {
    width: "100%",
    height: 190,
    borderRadius: 8,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#E5F4EA",
    borderWidth: 1,
    borderColor: "#D6E8DF",
  },
  centreDetailMapRoad: { position: "absolute", backgroundColor: "#FFFFFF", borderColor: "#D8DEE3", borderWidth: 1 },
  centreDetailMapRoadHorizontal: { left: -20, right: -20, top: 86, height: 24, transform: [{ rotate: "-8deg" }] },
  centreDetailMapRoadVertical: { top: -20, bottom: -20, left: "48%", width: 22, transform: [{ rotate: "12deg" }] },
  centreDetailMapLabel: { position: "absolute", fontSize: FONT.caption, fontWeight: "600", color: "#64748B" },
  centreDetailMapPin: {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: 38,
    height: 38,
    marginLeft: -19,
    marginTop: -19,
    borderRadius: 19,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  centreDetailSuggestions: { gap: 12, paddingBottom: 6, paddingRight: 18 },
  centreDetailSuggestionCard: {
    width: 235,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 7,
    elevation: 4,
  },
  centreDetailSuggestionImageWrap: { height: 112, position: "relative", backgroundColor: "#E5E7EB" },
  centreDetailSuggestionImage: { width: "100%", height: "100%" },
  centreDetailSuggestionBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.92)",
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  centreDetailSuggestionBadgeText: { fontSize: FONT.caption, fontWeight: "600", color: "#222222" },
  centreDetailSuggestionBody: { padding: 10, gap: 6 },
  centreDetailSuggestionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  centreDetailSuggestionTitle: { flex: 1, fontSize: FONT.secondary, fontWeight: "700", color: "#222222" },
  centreDetailSuggestionRating: { fontSize: FONT.caption, color: "#222222" },
  centreDetailSuggestionMeta: { fontSize: FONT.caption, color: "#5E6775" },
  centreDetailFooter: {
    minHeight: 72,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  centreDetailFooterPrice: { fontSize: FONT.body, color: "#343434" },
  centreDetailFooterAvailability: { marginTop: 4, fontSize: FONT.caption, color: "#6B6B6B" },
  centreDetailProgramsButton: {
    flex: 1,
    maxWidth: 190,
    minHeight: 42,
    borderRadius: 6,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
  },
  centreDetailProgramsButtonText: { fontSize: FONT.body, fontWeight: "600", color: "#FFFFFF" },
  analyticsScreen: { flex: 1, backgroundColor: "#FFFFFF", overflow: "hidden" },
  analyticsPassportContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    flexGrow: 1,
    paddingTop: 4,
    paddingBottom: 0,
    gap: 18,
  },
  analyticsWordmark: { marginHorizontal: 16, fontSize: 26, fontWeight: "700", color: "#1A1A1A" },
  analyticsWordmarkZ: { color: "#0ABAB5" },
  analyticsWatermarkWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: 760,
  },
  analyticsPassportChild: { alignItems: "center", alignSelf: "center", gap: 14, paddingHorizontal: 16 },
  analyticsPassportAvatar: { width: 168, height: 168, borderRadius: 84, backgroundColor: "#E5E7EB" },
  analyticsPassportNameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  analyticsPassportName: { fontSize: FONT.headerTitle, fontWeight: "700", color: "#1A1A1A" },
  analyticsPassportMetaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  analyticsPassportMeta: { fontSize: FONT.secondary, color: "#777777" },
  analyticsPassportCards: { gap: 20, marginTop: 12 },
  analyticsPassportCard: {
    minHeight: 100,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.09,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  analyticsPassportCardLast: { minHeight: 128 },
  analyticsPassportCardTitleRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  analyticsPassportCardTitle: { flexShrink: 1, fontSize: FONT.headline, fontWeight: "500", color: "#222222" },
  analyticsPassportCardDivider: { height: StyleSheet.hairlineWidth, marginTop: 7, marginLeft: 31, backgroundColor: "#777777" },
  analyticsPassportCardFooter: { minHeight: 32, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 },
  analyticsPassportCardFooterLast: { flex: 1, alignItems: "flex-start", paddingTop: 10 },
  analyticsPassportLastArrow: { alignSelf: "flex-end" },
  analyticsPassportCardDescription: { flex: 1, fontSize: FONT.caption, lineHeight: 16, color: "#777777" },
  passportMenuPanel: {
    flexGrow: 1,
    minHeight: 420,
    marginTop: 22,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 14,
    backgroundColor: "#F7F7F7",
  },
  passportCompanionCard: {
    minHeight: 174,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 3,
  },
  passportCompanionArt: { width: 96, height: 88 },
  passportDashboardRow: { flexDirection: "row", gap: 16 },
  passportDashboardCard: {
    flex: 1,
    minHeight: 194,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 3,
  },
  passportDashboardArt: { width: 108, height: 108 },
  passportMenuCardTitle: { fontSize: FONT.headerTitle, lineHeight: 21, fontWeight: "600", color: "#2A2A2A", textAlign: "center" },
  analyticsDashboardHeader: {
    width: "100%",
    maxWidth: 520,
    minHeight: 62,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  analyticsDashboardHeaderTitle: { flex: 1, fontSize: FONT.headerTitle, fontWeight: "500", color: "#222222", textAlign: "center" },
  analyticsDashboardBack: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "#F0F0F0" },
  analyticsDashboardHeaderSpacer: { width: 38 },
  analyticsDashboardContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 20,
    gap: 20,
  },
  analyticsChildIdentity: { minHeight: 112, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 15, padding: 16 },
  analyticsChildAvatar: { width: 85, height: 80, borderRadius: 40, backgroundColor: "#E5E7EB" },
  analyticsChildCopy: { flex: 1, alignItems: "center", gap: 8 },
  analyticsChildName: { fontSize: 18, fontWeight: "600", color: "#222222" },
  analyticsChildMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  analyticsChildMeta: { fontSize: 14, color: "#5E5E5E" },
  analyticsLevelBadge: { height: 25, borderRadius: 4, paddingHorizontal: 8, backgroundColor: "#D7F4F3", alignItems: "center", justifyContent: "center" },
  analyticsLevelText: { fontSize: 14, fontWeight: "600", color: "#222222" },
  analyticsMetricRow: { flexDirection: "row", gap: 16 },
  dashboardPictureCard: {
    minHeight: 131,
    borderRadius: 12,
    padding: 16,
    gap: 10,
    overflow: "hidden",
    justifyContent: "flex-start",
  },
  dashboardPictureBackdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, width: "100%", height: "100%" },
  dashboardPictureHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  dashboardPictureTitle: { flex: 1, fontSize: 16, fontWeight: "500", color: "#FFFFFF" },
  dashboardPatternBadge: { height: 25, borderRadius: 4, paddingHorizontal: 8, backgroundColor: "#FBF0D8", alignItems: "center", justifyContent: "center" },
  dashboardPatternText: { fontSize: 10, fontWeight: "600", color: "#222222" },
  dashboardPictureText: { fontSize: 10, lineHeight: 16, color: "#FFFFFF" },
  dashboardRecordCard: {
    minHeight: 100,
    borderRadius: 12,
    padding: 16,
    gap: 10,
    overflow: "hidden",
    justifyContent: "center",
  },
  dashboardBannerImage: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, width: "100%", height: "100%" },
  dashboardBannerTitle: { fontSize: 16, fontWeight: "500", color: "#FFFFFF" },
  dashboardBannerEmpty: { fontSize: 10, color: "#FFFFFF" },
  dashboardRecordRows: { gap: 4 },
  dashboardRecordRow: {
    minHeight: 22,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  dashboardRecordName: { flex: 1, fontSize: 10, color: "#FFFFFF" },
  dashboardRecordDate: { fontSize: 10, color: "#FFFFFF" },
  dashboardActionCard: {
    height: 100,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  dashboardActionTitle: { fontSize: 16, fontWeight: "500", color: "#FFFFFF" },
  dashboardMetricCard: {
    flex: 1,
    minHeight: 111,
    borderRadius: 12,
    padding: 16,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    gap: 4,
    backgroundColor: "#0ABAB5",
  },
  dashboardMetricValue: { fontSize: 16, fontWeight: "500", color: "#FFFFFF" },
  dashboardMetricLabel: { fontSize: 10, lineHeight: 14, color: "#FFFFFF" },
  activityInsightCard: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 18,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 3,
  },
  activityInsightHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  activityInsightTitle: { flex: 1, fontSize: FONT.headerTitle, lineHeight: 22, fontWeight: "700", color: "#1A1A1A" },
  activityInsightArt: { width: 72, height: 64 },
  activityInsightItems: { marginTop: 14, gap: 16 },
  activityInsightItem: { gap: 4 },
  activityInsightItemTitle: { fontSize: FONT.bodyLg, lineHeight: 20, fontWeight: "700", color: "#1A1A1A" },
  activityInsightItemBody: { fontSize: FONT.secondary, lineHeight: 18, color: "#6A6A6A" },
  analyticsBottomNav: {
    height: 82,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
    paddingTop: 12,
    paddingBottom: 22,
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFFFFF",
  },
  kpiRow: { flexDirection: "row", gap: 10 },
  kpiCard: { flex: 1, borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#fff", padding: 12 },
  kpiValue: { fontSize: FONT.heading, fontWeight: "700", color: "#111827" },
  kpiLabel: { marginTop: 4, fontSize: FONT.caption, color: "#6B7280" },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  settingLabel: { fontSize: FONT.body, color: "#111827", fontWeight: "500" },
  flowItem: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#fff", marginBottom: 8 },
  flowItemActive: { borderColor: "#0ABAB5", backgroundColor: "#EFFFFE" },
  flowTitle: { fontSize: FONT.bodyLg, fontWeight: "600", color: "#111827" },
  flowMeta: { marginTop: 4, fontSize: FONT.caption, color: "#6B7280" },
  helperText: { color: "#4B5563", lineHeight: 20 },
  lineItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    paddingVertical: 10,
  },
  lineItemText: { fontSize: FONT.bodyLg, color: "#111827", fontWeight: "600" },
  filterRow: { flexDirection: "row", gap: 8, paddingVertical: 4, marginBottom: 6 },
  filterPill: { borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#fff" },
  filterPillActive: { borderColor: "#0ABAB5", backgroundColor: "#EFFFFE" },
  filterPillText: { fontSize: FONT.caption, color: "#1F2937", fontWeight: "600" },
  loginHintBox: {
    borderWidth: 1,
    borderColor: "#CFF4F1",
    backgroundColor: "#F3FFFE",
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  loginHintTitle: { fontSize: FONT.secondary, fontWeight: "700", color: "#0B8A84", marginBottom: 2 },
  loginHintLine: { fontSize: FONT.caption, color: "#1F2937" },
  loginHintSub: { fontSize: FONT.caption, color: "#6B7280" },
  loginHintPwd: { marginTop: 6, fontSize: FONT.caption, color: "#0F766E", fontWeight: "700" },
  profileHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
  profileAvatar: { width: 48, height: 48, borderRadius: 24 },
  profileAvatarSmall: { width: 36, height: 36, borderRadius: 18 },
  inlineAvatarRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  inlineAvatar: { width: 32, height: 32, borderRadius: 16 },
  inboxIcon: { width: 18, height: 18, resizeMode: "contain", tintColor: "#6B7280" },
  previewShell: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#F9FAFB",
    padding: 10,
    gap: 8,
  },
  previewTitle: { fontSize: FONT.caption, color: "#6B7280", fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  previewPhone: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    minHeight: 260,
  },
  previewPage: { padding: 12, gap: 8 },
  previewHeading: { fontSize: FONT.heading, color: "#111827", fontWeight: "700" },
  previewHeroCard: { borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", padding: 10, backgroundColor: "#fff" },
  previewHeroImage: { width: "100%", height: 86, borderRadius: 8, marginBottom: 8 },
  previewHeroImageTall: { width: "100%", height: 110, borderRadius: 8, marginBottom: 8 },
  previewBannerImage: { width: "100%", height: 72, borderRadius: 10, marginBottom: 2 },
  previewHeroTitle: { fontSize: FONT.body, color: "#1F2937", fontWeight: "700" },
  previewMeta: { fontSize: FONT.caption, color: "#6B7280", marginTop: 3 },
  previewPillsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  previewPill: { borderRadius: 999, borderWidth: 1, borderColor: "#D1D5DB", paddingHorizontal: 10, paddingVertical: 5, backgroundColor: "#fff" },
  previewPillText: { fontSize: FONT.caption, color: "#1F2937", fontWeight: "600" },
  previewSearchInput: { borderRadius: 10, borderWidth: 1, borderColor: "#D1D5DB", paddingVertical: 10, paddingHorizontal: 12, backgroundColor: "#fff" },
  previewSearchText: { color: "#9CA3AF", fontSize: FONT.body },
  previewGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  previewGridCard: { width: "48%", borderRadius: 10, padding: 10, minHeight: 58, justifyContent: "flex-end", overflow: "hidden" },
  previewGridImage: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" },
  previewGridOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.15)" },
  previewGridText: { color: "#fff", fontSize: FONT.body, fontWeight: "700" },
  previewPriceBlock: { borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", padding: 10, backgroundColor: "#fff" },
  previewPriceNow: { fontSize: FONT.heading, color: "#111827", fontWeight: "700" },
  previewSubHeading: { fontSize: FONT.secondary, color: "#111827", fontWeight: "700", marginBottom: 6 },
  previewLinkText: { fontSize: FONT.caption, color: "#374151", textDecorationLine: "underline", marginBottom: 6 },
  previewCalendarBlock: { borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", padding: 10, backgroundColor: "#fff" },
  previewListRow: { borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#fff", padding: 10 },
  previewStatsRow: { flexDirection: "row", gap: 8 },
  previewStatCard: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", paddingVertical: 10, alignItems: "center", backgroundColor: "#fff" },
  previewStatValue: { fontSize: 18, color: "#111827", fontWeight: "700" },
  previewStatLabel: { fontSize: FONT.caption, color: "#6B7280", marginTop: 2 },
  previewCompanionHero: { borderRadius: 10, padding: 12, backgroundColor: "#EFFFFE", borderWidth: 1, borderColor: "#B7F2EE" },
  previewCompanionName: { fontSize: 18, color: "#0B8A84", fontWeight: "700" },
  companionTabsRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  companionTab: { borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: "#fff" },
  companionTabActive: { borderColor: "#0ABAB5", backgroundColor: "#EFFFFE" },
  companionTabText: { fontSize: FONT.caption, color: "#1F2937", fontWeight: "600" },
  companionBadge: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  companionBadgeText: { fontSize: FONT.bodyLg, color: "#1F2937", fontWeight: "700" },
  sectionArtImage: { width: "100%", height: 90, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: "#DBEAFE", backgroundColor: "#F4FAFF" },
  previewAvatarRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  previewAvatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: "#E5E7EB" },
  previewLogoWrap: { alignItems: "center", justifyContent: "center", marginBottom: 8, gap: 6 },
  previewLogoMark: { width: 78, height: 92, resizeMode: "contain" },
  previewLogoMarkCompact: { width: 66, height: 78 },
  previewLogoWord: { width: 105, height: 28, resizeMode: "contain" },
  loginRoleRow: { flexDirection: "row", borderRadius: 12, backgroundColor: "#0ABAB5", padding: 4, marginBottom: 8 },
  loginRoleTabActive: { flex: 1, textAlign: "center", color: "#0ABAB5", backgroundColor: "#fff", paddingVertical: 8, borderRadius: 8, fontWeight: "700" },
  loginRoleTab: { flex: 1, textAlign: "center", color: "#fff", paddingVertical: 8, fontWeight: "600" },
  paymentRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  paymentIcon: { width: 23, height: 16, resizeMode: "contain" },
  bottomNavWrap: {
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginTop: 8,
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  bottomNavIconWrap: {
    width: 36,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  bottomNavIconActive: { backgroundColor: "#EFFFFE" },
  bottomNavIcon: { width: 20, height: 20, resizeMode: "contain" },
  realTabIconWrap: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  realTabIconWrapActive: { backgroundColor: "transparent" },
  realTabIcon: { width: 24, height: 24, resizeMode: "contain" },
  profileTabAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#E5E7EB" },
  profileTabAvatarActive: { borderWidth: 2, borderColor: "#3BC8C4" },
  primaryDisabledMain: { opacity: 0.45 },
})
