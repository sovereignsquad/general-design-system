// The GDS export that replaces each Mantine and icon-library name. gds-parts.test.js checks
// every name here against the package sources.

/** `@mantine/core` components that GDS re-exports under the same name. */
export const PASSTHROUGHS = new Set(`Accordion ActionIcon Anchor Badge Box Button Center Checkbox Container Fieldset Group Loader Modal
MultiSelect NumberInput PasswordInput Progress Radio ScrollArea Select SimpleGrid Slider Stack Switch Table
Tabs Textarea TextInput ThemeIcon Tooltip`.split(/\s+/));

const MANTINE_CORE_PARTS = {
  Alert: ['InlineAlert'],
  AppShell: ['DiscoveryShell', 'DocsShell', 'PublicShell'],
  AspectRatio: ['GdsMediaFrame', 'MediaWithFallback'],
  Avatar: ['GdsGeneratedAvatar'],
  Breadcrumbs: ['GdsBreadcrumbs'],
  Card: ['ListingCard', 'SectionPanel', 'InfoCard'],
  Chip: ['ChoiceChip', 'GdsChipMultiSelect'],
  Code: ['DocsCodeBlock'],
  ColorSchemeScript: ['getGdsAppearanceScript'],
  Dialog: ['GdsDialog'],
  Drawer: ['GdsDrawer', 'AdminDetailDrawer'],
  FileInput: ['MediaField', 'UploadDropzone', 'AdminFileUpload'],
  Flex: ['GdsInline', 'GdsCluster'],
  Grid: ['GdsGrid', 'GdsColumnGrid'],
  Image: ['MediaWithFallback', 'GdsMediaFrame'],
  Indicator: ['GdsCountBadge', 'GdsCountAnchor'],
  MantineProvider: ['GdsProvider'],
  Menu: ['GdsActionMenu'],
  NavLink: ['SidebarNavItem', 'SemanticNavLink'],
  Paper: ['SectionPanel'],
  Pill: ['GdsRemovableTag'],
  Rating: ['GdsRatingDisplay', 'GdsRatingScale'],
  SegmentedControl: ['GdsSegmentedControl'],
  Skeleton: ['GdsSkeleton'],
  Stepper: ['GdsWizardStepper'],
  Text: ['BodyText', 'MetadataText', 'LabelText', 'InlineText'],
  Title: ['PageTitle', 'SectionTitle', 'CardTitle'],
  Tree: ['GdsTreeView'],
  UnstyledButton: ['SemanticButton', 'Button', 'ActionIcon'],
  VisuallyHidden: ['VisuallyHidden'],
};

const TABLER_ICONS = `
IconAlertCircle:Danger IconAlertTriangle:Warning IconArchive:Archive IconArrowBackUp:Reply
IconArrowDown:ArrowDown IconArrowForwardUp:Forward IconArrowLeft:Back IconArrowsLeftRight:Compare
IconArrowsMove:Move IconArrowsSort:Sort IconArrowUp:ArrowUp IconAward:Grade IconBan:Cancel
IconBell:Notifications IconBlockquote:Quote IconBold:Bold IconBolt:Flash IconBook:Course
IconBookmark:Bookmark IconBooks:Class IconBuilding:Building IconCalendar:Calendar IconCalendarTime:Schedule
IconCamera:Capture IconCameraRotate:Flip IconCertificate:Certificate IconChartBar:Analytics
IconCheck:Success IconChecklist:Checklist IconChecks:Complete IconChevronDown:ChevronDown
IconChevronLeft:ChevronLeft IconChevronRight:ChevronRight IconChevronUp:ChevronUp IconCircleCheck:Confirmed
IconClearAll:Clear IconClock:Time IconClockCheck:Freshness IconClockExclamation:Stale IconCode:InlineCode
IconCoin:Price IconCopy:Copy IconCopyPlus:Duplicate IconCreditCard:Payment IconCrown:Crown
IconCurrencyDollar:Currency IconDashboard:Dashboard IconDeviceFloppy:Save IconDoorExit:Logout
IconDotsVertical:More IconDownload:Download IconEdit:Edit IconExternalLink:ExternalLink IconEye:Eye
IconEyeOff:EyeOff IconFileExport:Export IconFileImport:Import IconFileInfo:SourceInfo IconFileText:Draft
IconFilter:Filter IconFingerprint:Biometric IconFlag:Goal IconFlame:Streak IconFolder:Folder IconGift:Reward
IconGripVertical:DragHandle IconH1:Heading1 IconH2:Heading2 IconHeart:Favorite IconHelpCircle:Help
IconHistory:History IconHome:Home IconInbox:Inbox IconInfoCircle:Info IconItalic:Italic IconKey:Key
IconLanguage:Language IconLayoutGrid:Grid IconLayoutKanban:Kanban IconLink:Link IconList:List
IconListNumbers:OrderedList IconLock:Lock IconLockOpen:Unlock IconLogin:Login IconMail:Mail
IconMapPin:Location IconMenu2:Menu IconMessage:Message IconMinus:Remove IconMoodKid:Child IconMoon:Moon
IconNotebook:Lesson IconPackage:Package IconPalette:Theme IconPaperclip:Attach IconPercentage:Discount
IconPhone:Phone IconPhoto:Gallery IconPlayerPause:Pause IconPlayerPlay:Play IconPlus:Add IconPrinter:Print
IconQrcode:QrCode IconRefresh:Refresh IconRocket:Start IconSchool:Student IconSearch:Search IconSend:Send
IconSettings:Settings IconShare:Refer IconShieldCheck:Verify IconShoppingCart:Cart IconSquareCheck:Check
IconSquareX:Uncheck IconStar:Star IconStarFilled:StarFilled IconStrikethrough:Strikethrough IconSun:Sun
IconTag:Tag IconTarget:Habit IconThumbUp:Confirm IconToggleLeft:Toggle IconTool:Tool IconTrash:Delete
IconTrashOff:Restore IconTrendingDown:TrendingDown IconTrendingUp:TrendingUp IconTrophy:Trophy
IconUnderline:Underline IconUpload:Upload IconUser:Profile IconUserPlus:Register IconUsers:Users
IconUsersGroup:Family IconVideo:Record IconWallet:Wallet IconWifi:Connectivity IconWorld:Globe IconX:Close`;

/** GDS parts by Mantine package and imported name. `*` stands for every name of a package. */
export const MANTINE_PARTS = {
  '@mantine/core': {
    ...Object.fromEntries([...PASSTHROUGHS].map((name) => [name, [name]])),
    ...MANTINE_CORE_PARTS,
  },
  '@mantine/hooks': { useMediaQuery: ['useGdsBreakpoint'], useReducedMotion: ['useGdsReducedMotion'] },
  '@mantine/dates': {
    DateInput: ['GdsDateInput'],
    DatePickerInput: ['GdsDateInput', 'GdsDateRangeInput'],
    DateTimePicker: ['GdsDateTimeInput'],
  },
  '@mantine/form': { useForm: ['useGdsForm'] },
  '@mantine/modals': { '*': ['useGdsConfirm', 'GdsDialog'] },
  '@mantine/notifications': { '*': ['useGdsToasts', 'showGdsNotification'] },
  '@mantine/dropzone': { '*': ['UploadDropzone'] },
  '@mantine/charts': { '*': ['GdsChart'] },
  '@mantine/spotlight': { '*': ['CommandPalette'] },
  '@mantine/tiptap': { '*': ['GdsRichTextEditor'] },
};

/** `GdsIcons` key by `@tabler/icons-react` export. */
export const TABLER_PARTS = Object.fromEntries(TABLER_ICONS.trim().split(/\s+/).map((entry) => entry.split(':')));

/** Icon libraries other than Tabler. `GdsIcon` and `GdsIcons` replace each of them. */
export const ICON_LIBRARIES = /^(?:react-icons|lucide(?:-react)?|@heroicons\/react|@phosphor-icons\/react|phosphor-react|react-feather|feather-icons|@fortawesome\/[\w-]+|@mui\/icons-material|@radix-ui\/react-icons|@ant-design\/icons|@iconify\/react|@tabler\/icons|@tabler\/icons-webfont|bootstrap-icons|ionicons|material-icons)(?:\/|$)/;
