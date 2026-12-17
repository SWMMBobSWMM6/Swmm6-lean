# Recheck at OpenSWMM 8434aeab (17 December 2026)

46 commits after 598b907f. Caleb Buahin's commits for this assessment:

| Finding | Commit | Result here (routing continuity error, %) |
|---|---|---|
| S6-10 MIN_SURFAREA floor | efc60660 (Newton step, both engines, adapted from the v2 patch, no under-relaxation) | SLOT EXPLICIT Small_Pump_FM 45.854 -> 0.030, pump_exam 59.278 -> 0.358, Hazen-Williams 49.135 -> -0.003; One_Sub_Pump_Model 1.475 unchanged |
| S6-12/13 DYNAMIC_SLOT end credit | 1b8ff7c8 (0.5*Ts over the input length) | outletdividers DYNAMIC_SLOT EXPLICIT 0.967 -> 0.441 (SEMI_IMPLICIT 0.451 -> 1.735, the S6-14 remainder) |
| S6-9 SAVE HOTSTART | d1041bd7 (stops at start) | ERROR 331 "(SAVE HOTSTART)" in the report, exit 12, before routing |
| S6-17 stage boundary storage | dcdfc820 (books the outfall's surface-area share times its end-depth change), issue #304 | EXAM2_WITH_TIDE 8 h 12.089 -> 3.113; 10 min 1.015 -> 0.033; 2 h 9.219 -> 5.174 |
| Credit | 1fcd4026 AUTHORS, c113efe5 CHANGELOG (#265, #266, swmm6-lean S6-9/12/13) | |

Key decks on 598b907f, 598b907f + v2 and 8434aeab: recheck843.txt.

## What remains on S6-17

The share books (w_mid + w2) L / 4 per foot of stage change; the conduit's volume (A(y1) + A(y2)) L / 2 changes by w2 L / 2 per foot when the far end does not move. EXAM2_WITH_TIDE's conduit 1030 is a triangle (A = 3y^2) whose upstream junction is dry, so w_mid = w2 / 2 and the share books 3/4 of the change. With the deck's inflows removed the error goes from 49.826% (598b907f) to 12.447% (8434aeab), a ratio of 0.2498. A FIXED stage at -2 ft reads 0.386% on both; a FREE outfall 0.012%. Step size and LENGTHENING_STEP do not move it (3.113% at 30 s variable, 3.035% at a fixed 1 s); the flap gate does not either.

## Worse since 598b907f

air_release_valve SLOT EXPLICIT: -0.487 (598b907f) / -5.232 (598b907f + v2) / 6.225 (8434aeab).
