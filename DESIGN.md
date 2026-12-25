# OpenCampus student experience

## Overview
Use the open book mark and warm paper surfaces. The library engraving identifies the home page. Keep course content, assessments and administration clear of decorative illustrations.

## Colors
Use pine #103D36 for the feature and primary navigation, gold #E7CC94 for accents on pine, ivory #FAF9F5 for the page, #FFFEFA for cards, #122F2A for text and #53655E for supporting copy. Pair progress bars with a numeric value.

## Typography
Source Serif 4 Variable for the wordmark, greeting and section headings. Inter Variable for controls, data and course names. Both are served locally through Fontsource. Wrap long titles.

## Layout
Align the header and student home to a 1160px maximum and 90% fluid width. Switch the course shelf from three columns to two at 960px and one at 680px. Collapse navigation at 850px. Keep touch targets at least 44px tall.

## Components
Use one prominent course action. Prioritize a started course in the continue-learning response. Keep course artwork when present and supply geometric covers on missing or failed images. Present actual activity counts. Offer discovery when no active enrollment exists. On analytics failure retain access to My courses and retry.

## Implementation
Scope new styles to .campus in client/src/components/student-view/campus.css. Use native links for routes and modal dialogs for search, notifications and account controls. Keep focus visible and respect reduced motion.
