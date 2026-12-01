# App Store / Google Play listing (draft)

Replace **[Name]** with the final app name. Character limits are Apple's.

**Name (30):** [Name]: ESC Inspections

**Subtitle (30):** Erosion & sediment reports

**Category:** Business (secondary: Productivity) · **Age rating:** 4+ · **Price:** Free (team plans sold outside the app for now)

**Promotional text (170):**
Snap a photo, tap what's wrong, and send a complete erosion and sediment control inspection report that follows your municipality's rules. Built in Alberta for Canadian sites.

**Description:**
[Name] turns weekly and after-rain ESC inspections into finished reports before you leave the site.

PHOTO IT, TAP IT, DONE
• Photograph each control (silt fence, inlet protection, construction entrance and more) and tap its condition and what's wrong.
• The observation, corrective action, priority and due date are drafted for you in clear, professional wording you can edit.
• Works with no signal. Everything is saved on your phone as you go.

YOUR MUNICIPALITY'S RULES, BUILT IN
• Rule packs for every province and territory, plus cities that publish their own ESC requirements: Calgary, Edmonton, Airdrie, Cochrane, Okotoks, Chestermere, Rocky View, Surrey, Burnaby, North Vancouver, London and more.
• The right checklist, rain trigger, inspection frequency, fix deadlines and required report fields for each site.
• Water-quality sampling with turbidity and pH limits where municipalities set them.

NOTHING FALLS THROUGH THE CRACKS
• Open deficiencies come back at the next inspection until they're closed with an "after" photo.
• Rainfall for each site is pulled automatically, with an alert when a post-rain inspection is due.
• A running deficiency log in Excel.

REPORTS READY TO SEND
• A PDF and/or Word report for each site: project and inspector details, checklist, follow-up of earlier items, every control with a time-stamped photo, and a signed summary.
• Your company logo, report colour and signature on every report.
• Email them straight from the field, with an optional copy to your manager.

BUILT FOR TEAMS (OPTIONAL)
• Sign in to back up your work and share sites and the deficiency log with your company.
• Owners invite inspectors by email. Data is stored in Canada.

[Name] is a reporting tool. The inspector named on each report is responsible for the inspection and its content. Rule packs summarize published municipal and provincial documents; always confirm against your approved ESC plan and permits.

**Keywords (100):** erosion,sediment,ESC,inspection,silt fence,stormwater,construction,CISEC,compliance,site report

**Support URL:** https://ibrahim1249-sys.github.io/ESC-Filler/site/ (move to your own domain later)
**Privacy policy URL:** https://ibrahim1249-sys.github.io/ESC-Filler/site/privacy.html

## App Privacy answers (App Store Connect → App Privacy)
Data collected, **only if the person signs in**:
- Contact Info → **Email address**: App Functionality · Linked to the user · Not used for tracking
- Contact Info → **Name**: App Functionality · Linked · Not tracking
- User Content → **Photos**, and **Other user content** (inspection records): App Functionality · Linked · Not tracking
- Location: **Not collected.** The site coordinates a user enters are part of their records, and the phone's location is only used on the device when they tap "Use my location".
- No tracking, no ads, no analytics.

## Notes for the App Review team
> [Name] works fully without an account: open the app, enter a name in Setup, tap "Add sample sites to try it", then Save and Start trip to inspect a site and build reports.
> Team features: Setup → Team and cloud sync → "Sign in with a password instead". Demo account: review@[yourdomain] / [password]. Account deletion: Team and sync → Delete my account.

(Before submitting, create that demo user in Supabase: Authentication → Users → Add user → Create new user, with "Auto Confirm User" ticked. Put the password above.)

## Screenshots
`store/screenshots/appstore_1-6.png` are 1320 × 2868 (Apple's 6.9" iPhone size). Re-run `store/store_shots.py` + `compose.py` after renaming so the header shows the new name.
