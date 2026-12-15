// Building blocks for custom components
export { useEnter, useExit, usePress, presetStyle, mergeMotion, Animate, Stagger, Breathe, type Preset, type EnterOptions, type AnimateProps, type StaggerProps, type BreatheProps } from "./animate.js";
export { Theme, useTheme, useAccent, createTheme, defaultTheme, lightTheme, type ThemeTokens } from "./theme.js";

// Text
export { WordBuild, WordSwap, Typewriter, BlurReveal, Counter, Underline, parseWords, useTyped, type WordBuildProps, type WordSwapProps, type TypewriterProps, type BlurRevealProps, type CounterProps } from "./text.js";

// Camera and interaction
export { Camera, Anchor, useCameraZoom, useAnchorRect, useAnchors, type CameraKey, type CameraProps, type Pose, type AnchorRect } from "./camera.js";
export { Cursor, type CursorPoint, type CursorProps } from "./cursor.js";

// AI assistant scenes
export { Orb, ChatBubble, Thinking, StatusCycle, StreamText, VoiceWave, type OrbProps, type BubbleProps, type StatusItem } from "./ai.js";

// Payoffs
export { Checklist, CheckCircle, Spinner, ProgressBar, Toast, Confetti, type ChecklistItem } from "./payoff.js";

// Layout
export { ScatterGather, scatterLayout, Carousel3D, SplitPanel, Isolate, Center, FlashCuts, type ScatterGatherProps, type Carousel3DProps, type SplitPanelProps, type FlashCutsProps } from "./layout.js";

// Devices and backgrounds
export { Phone, Browser, StatusBar, type DeviceProps } from "./devices.js";
export { MeshGradient, Solid, Spotlight, Grain, type MeshGradientProps, type GrainProps } from "./backgrounds.js";
export { Sticker, type StickerProps } from "./sticker.js";

// Structure
export { Series, planSeries, seriesDuration, useSceneBeats, type TransitionKind } from "./series.js";
export { EndCard, Chip, type EndCardProps } from "./endcard.js";
export { MotionTheme, useMotionDirection, KineticText, type MotionDirection, type KineticTextProps } from "./direction.js";
export { SharedElement } from "./shared.js";
