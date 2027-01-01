# Architecture Decision Records (ADRs)

Lightweight records of non-trivial architectural decisions — **context → decision →
consequences** — so the locked decisions and future ones are traceable and
`KOKONADA_ARCHITECTURE_MASTER.md` can stay lean (per `docs/ORCHESTRATOR_FABLE.md`
`<engineering_excellence>`).

## How to add one
1. Copy the shape of an existing ADR. Number sequentially (`NNNN-kebab-title.md`).
2. Status: `Proposed` → `Accepted` → (`Superseded by NNNN` / `Deprecated`).
3. Keep it short. One decision per file. Link the PR that implements it.

## Index
| # | Decision | Status |
| :-- | :--- | :--- |
| [0001](0001-100-percent-free-app.md) | 100% free app — no paywalls, no paid tiers | Accepted (locked) |
| [0002](0002-full-react-native-migration-web-sunset.md) | Full React Native migration; web sunset | Accepted (locked) |
| [0003](0003-design-for-both-infra-ports.md) | Design-for-both infra behind Repository/Adapter ports | Accepted (locked) |
| [0004](0004-never-pure-llm-audio-features.md) | Never pure-LLM audio features | Accepted (locked) |
| [0005](0005-zero-knowledge-biometrics.md) | Zero-knowledge biometrics (field-level AES-256-GCM) | Accepted (locked) |
| [0006](0006-in-process-workers.md) | In-process BullMQ workers on Railway free plan | Accepted |
| [0007](0007-mobile-ci-node-24-interim.md) | Mobile CI pinned to Node 24 (interim) | Accepted (interim — see [#84](https://github.com/DanielMalede/Kokonada/issues/84)) |
| [0008](0008-global-feature-caches-excluded-from-erasure.md) | Global feature caches excluded from GDPR erasure | Accepted |
| [0009](0009-calm-bioluminescent-design-language.md) | Design language: Calm/Premium × Bioluminescent Depth, biometric-regulation UI | Accepted (Vision-Frame gate pending) |
| [0010](0010-global-corpus-cc0-only-provider-agnostic.md) | Global corpus: CC0-only, provider-agnostic identity | Accepted |
| [0011](0011-spotify-content-containment.md) | Spotify Content containment (corpus, feature store, erasure, bandit) | Accepted |
| [0012](0012-learning-compliance.md) | Learning compliance: state-space buckets for all, `mbid:`-only track posteriors | Accepted |
| [0013](0013-state-model.md) | Affect state model: four layers, taxonomy as an injected port, physiology never writes valence | Accepted |
| [0014](0014-embedding-v2.md) | Embedding v2: separately-normalised audio/genre blocks, IDF genre bag over the `mbid:` slice, tempo on a circle | Accepted |
| [0015](0015-withdrawal-erases-learned-personalization.md) | Withdrawing Art. 9 consent erases RewardEvent and PersonalWeights; the per-provider-disconnect exclusion stands unchanged | Accepted; superseded in part (learning) by [0019](0019-learning-ledger.md) |
| [0016](0016-launch-platform.md) | Launch platform: **Android-first**. iOS builds green on CI; the residual blocker is sign+submit+verify, behind an Apple enrolment that does not exist. Launch ~2027, no deadline | Accepted |
| [0017](0017-design-system-v2.md) | Design system v2: StyleSheet with our own tokens and primitives; token pipeline, isolated v2 layers, never-red | Proposed |
| [0018](0018-garmin-music-fence.md) | The Garmin music fence: until Garmin permits it in writing, Health API data reaches no store a generation reads (a frozen code constant, closed by default, plus a `VitalSample` read filter); PR-B's display store is written out as its approved-plan text | Accepted |
| [0019](0019-learning-ledger.md) | Learning ledger: per-moment rows with exact forgetting and never-learned inputs; withdrawal erases only HR-derived rows; reset lives in "מה Kokonada למדה" | Proposed |
| [0020](0020-moment-split.md) | Moment split: `Moment`, `MomentRow` and `MomentTracks`, each with its own retention (HR rows 30 days, answers until the moment is deleted) | Proposed |
| [0021](0021-hr-offer-contract.md) | HR offers: the server offers, the phone reports shown, the server counts; at most 2 per set, one gate, lock-screen answer, `HR_OFFERS_ENABLED` default off | Proposed |
| [0022](0022-android-background-runtime.md) | Android background runtime: `connectedDevice` foreground service, notification channel and actions, WorkManager outbox bound to the consent grant, FLAG_SECURE, BiometricPrompt app lock; Health Connect heart rate only, 30 days | Proposed |
