// The F10 lanes for batch B1, the controls (PR-F10-B1a) and the chrome and legal components (PR-F10-B1b), for batch
// B2, the media, legal and Options components (PR-F10-B2), and for batch B3, the consent, dialog, mark and placeholder
// components (PR-F10-B3): the components the B1, B2 and B3 pages compose. Pages import from here; the components below import each other by file. The hero parts,
// InlineNotice, LegalReader and the Well keep their own entry points.

export { AiDisclosure, AI_DISCLOSURE_KEY, type AiDisclosureKey, type AiDisclosureProps } from './AiDisclosure/AiDisclosure.tsx';
export { Announcer, type AnnouncerProps } from './Announcer/Announcer.tsx';
export { AppleSignInSlot, type AppleSignInSlotProps } from './AppleSignInSlot/AppleSignInSlot.tsx';
export { AttributionSlot, type AttributionLogos, type AttributionSize, type AttributionSlotProps } from './AttributionSlot/AttributionSlot.tsx';
export { Avatar, type AvatarProps } from './Avatar/Avatar.tsx';
export { Button, type ButtonProps, type ButtonVariant } from './Button/Button.tsx';
export { Checkbox, type CheckboxProps } from './Checkbox/Checkbox.tsx';
export { ConsentChoicePair, type ConsentChoice, type ConsentChoicePairProps } from './ConsentChoicePair/ConsentChoicePair.tsx';
export {
  ConsentDocument,
  moreBelow,
  PreviewMarker,
  ScrollCue,
  type ConsentBlock,
  type ConsentDocumentProps,
  type ConsentListItem,
  type PreviewMarkerProps,
  type ScrollCueProps,
} from './ConsentDocument/ConsentDocument.tsx';
export { ConnectionBanner, type BannerDown, type BannerWords, type ConnectionBannerProps } from './ConnectionBanner/ConnectionBanner.tsx';
export { CoverArt, type CoverArtProps, type CoverSource } from './CoverArt/CoverArt.tsx';
export { Dialog, DIALOG_GUARD_MS, type DialogAction, type DialogProps } from './Dialog/Dialog.tsx';
export { EmotionListSheet, type EmotionListItem, type EmotionListSheetProps } from './EmotionListSheet/EmotionListSheet.tsx';
export { EmptyState, type EmptyAction, type EmptyStateProps } from './EmptyState/EmptyState.tsx';
export { ErrorState, type ErrorAction, type ErrorStateProps } from './ErrorState/ErrorState.tsx';
export { GoogleSignInButton, type GoogleSignInButtonProps, type GoogleSignInImages } from './GoogleSignInButton/GoogleSignInButton.tsx';
export { Heading, type HeadingLevel, type HeadingProps } from './Heading/Heading.tsx';
export { Icon, type IconName, type IconProps, type IconSize, type IconTone } from './Icon/Icon.tsx';
export { IconButton, type IconButtonProps } from './IconButton/IconButton.tsx';
export { LegalLinks, type LegalDoc, type LegalLinkItem, type LegalLinksProps } from './LegalLinks/LegalLinks.tsx';
export { Link, type LinkProps } from './Link/Link.tsx';
export { LinkBack, type LinkBackProps } from './LinkBack/LinkBack.tsx';
export { ListRow, type ListRowProps } from './ListRow/ListRow.tsx';
export { MarkChip, type MarkChipProps } from './MarkChip/MarkChip.tsx';
export { MedicalDisclaimer, MEDICAL_CONSULT_KEY, MEDICAL_DISCLAIMER_KEY, type MedicalDisclaimerProps, type MedicalKey } from './MedicalDisclaimer/MedicalDisclaimer.tsx';
export { MomentMark, type MomentMarkProps } from './MomentMark/MomentMark.tsx';
export { NavBar, type NavBarProps, type NavTab } from './NavBar/NavBar.tsx';
export { NavItem, type NavItemProps } from './NavItem/NavItem.tsx';
export { NowPlayingStrip, type NowPlayingStripProps } from './NowPlayingStrip/NowPlayingStrip.tsx';
export { NumberText, type NumberTextProps } from './NumberText/NumberText.tsx';
export { PagerDots, type PagerDotsProps } from './PagerDots/PagerDots.tsx';
export { ProgressText, type ProgressTextProps } from './ProgressText/ProgressText.tsx';
export { ProgressTrack, type ProgressTrackProps } from './ProgressTrack/ProgressTrack.tsx';
export { RadioGroup, type RadioGroupProps, type RadioOption } from './RadioGroup/RadioGroup.tsx';
export { LabModeProvider, useLabMode } from './ReservedSlot/labMode.tsx';
export { ReservedSlot, type HeldCopyProps, type ReservedPlaceProps, type ReservedSlotProps } from './ReservedSlot/ReservedSlot.tsx';
export { ScreenFrame, type FrameInsets, type ScreenFrameProps } from './ScreenFrame/ScreenFrame.tsx';
export { Sheet, type SheetProps } from './Sheet/Sheet.tsx';
export { Skeleton, type SkeletonProps } from './Skeleton/Skeleton.tsx';
export { SourceTag, type SourceTagProps } from './SourceTag/SourceTag.tsx';
export { StatusMark, type StatusMarkProps } from './StatusMark/StatusMark.tsx';
export { Text, textStyle, type TextAlign, type TextProps, type TextScript, type TextTone, type TextWeight, type TypeRole } from './Text/Text.tsx';
export { TextField, type TextFieldProps } from './TextField/TextField.tsx';
export { Toggle, type ToggleProps } from './Toggle/Toggle.tsx';
export { TopBar, type TopBarModal, type TopBarProps, type TopBarPushed, type TopBarRoot } from './TopBar/TopBar.tsx';
export { TrackMeta, type TrackMetaProps, type TrackMetaVariant } from './TrackMeta/TrackMeta.tsx';
export { TrackRow, type TrackRowProps } from './TrackRow/TrackRow.tsx';
export { Transport, type TransportLabels, type TransportProps, type TransportRestrictions } from './Transport/Transport.tsx';
export { VoiceText, type VoiceSize, type VoiceTextProps } from './VoiceText/VoiceText.tsx';
