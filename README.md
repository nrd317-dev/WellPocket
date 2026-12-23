# WellPocket

WellPocket is a patient focused SMART on FHIR viewer. It brings a patient's recorded information and personal care accommodations into one readable screen.

App: https://nrd317-dev.github.io/WellPocket/

Repository: https://github.com/nrd317-dev/WellPocket

## Launch instructions

1. Open [WellPocket patient launch](https://nrd317-dev.github.io/WellPocket/).
2. Press Sign In
3. Note: This uses the **SMART Health IT R4 sandbox**: https://launch.smarthealthit.org/v/r4/sim/. The app is configured for **patient standalone** launch. There are no public configuration values to enter in the WellPocket launch page. All patient data is synthetic. There is NO live patient data used.
4. Select "browse sandbox patients" to open the SMART Patient Browser and select any patient and the checkbox on the left side of the name, press OK.
6. After the sandbox returns you to WellPocket, Select Approve to authorize the application and read patient information.
7. On the Dashboard, look for the patient's name and the sections **About Me**, **Patient Flags**, **Mobility Aids and Devices**, **Detected Issues**, **Vision Prescriptions**, **Conditions and Allergies**, and **Active Prescriptions**. Sections start expanded if there is data, collapsed if there is no active data and can be individually collapsed, or all at once using **Collapse All** / **Expand All**. Some sections may say that no active records are recorded or that data could not be loaded.
8. To explore the app, open the header menu for **Print**, **PocketCard**, and **Settings**.
9. Settings lets you turn on high contrast or zoom in/out.
10. PocketCard lets you create your own accommodation cards that pulls specific patient accommodations and devices. Select "create a pocketcard" to create a new one, then give it a title and/or add additional details. Once specific accommodations are selected from the chart and saved, they can be viewed and a QR Code generated. 

## Requirement 1: Working app and clear purpose

### Who it is for

WellPocket is for patients who want to understand their recorded information and communicate accommodations and health needs to various settings. Caregivers and support people can help a patient review or share a PocketCard.

### Problem addressed

Patients may need to repeat accommodation requests across care settings. Their relevant information can also be spread across different parts of a health record. WellPocket brings key details into one view and lets patients prepare a reusable summary of their needs.

### What users can do

- Review the patient’s details, active flags, mobility aids and devices, conditions, allergies, and active prescriptions.
- Collapse or expand sections, adjust text size, zoom and contrast in Settings, or print the view.
- Create a PocketCard for a care setting, select accommodations from the record and add personal details.
- View, edit, delete or share a PocketCard using its QR code. Someone scanning the code can open the shared card on a phone.

### Demonstration

1. Open the [patient launch page](https://nrd317-dev.github.io/WellPocket/launch.html) and follow the sandbox sign-in steps above using a synthetic patient.
2. On the patient screen, review the sections and use **Collapse all** to shorten the view. Expand a section to see its details.
3. Open **PocketCard** from the header menu and select **Create a PocketCard**.
4. Follow the prompts to name the card, add details and select accommodations on the patient screen. Save the selection to the PocketCard.
5. View the saved card and select **QR Code** to show the code for sharing. Use a synthetic card for the demonstration.

### Improvements beyond the starter

The starter patient viewer provided a foundation for displaying a SMART patient record. WellPocket adds a grouped view of flags, devices, conditions, allergies and prescriptions, along with collapsible sections and accessibility controls. The PocketCard workflow lets patients assemble a care setting summary and share it through a QR code. This gives patients a way to communicate selected accommodations during a visit.

## Requirement 2: FHIR data retrieval and use

WellPocket connects to the SMART Health IT R4 sandbox and displays information associated with the selected patient.
Sandbox: https://launch.smarthealthit.org/v/r4/sim/.../fhir

| FHIR resource | Requests Code | Relationship and Use |
| --- | --- | --- |
| `Patient` | 	'Patient/<patientId>' | Retrieves the selected patient's information. Displays their name, gender, birth date, age, contact information and preferred language. The patient ID connects the remaining requests to this patient. |
| `Flag` | 'Flag?patient=<patientId>&_count=100' | Retrieves flags associated with the patient. Displays active flags, their categories and recorded periods. |
| `DeviceUseStatement` | 'DeviceUseStatement?patient=<patientId>&_count=100' | Retrieves statements describing devices used by the patient. Links each active use statement to its corresponding Device resource. |
| `Device` | 'Device?patient=<patientId>&_count=100' | Retrieves patient-associated devices. Matches device references to device names and types to display mobility aids and devices. |
| `Condition` | 'Condition?patient=<patientId>&_count=100' | Retrieves conditions associated with the patient. Displays conditions with active, recurrence or relapse clinical status and available notes. |
| `AllergyIntolerance` | 'AllergyIntolerance?patient=<patientId>&_count=100' | Retrieves the patient's allergy records. Displays active allergies, reactions, criticality and available notes alongside conditions. |
| `MedicationRequest` | 'MedicationRequest?patient=<patientId>&_count=100' | Retrieves medication requests associated with the patient. Displays active prescriptions, dosage instructions and prescription dates. |
| `DetectedIssue` | 'DetectedIssue?patient=<patientId>&_count=100' | Retrieves clinical concerns associated with the patient. Displays issue descriptions, severity, status, dates and mitigation actions when available. |
| `VisionPrescription` | 'VisionPrescription?patient=<patientId>&_count=100' | Retrieves the patient's vision prescriptions. Displays available lens specifications, eye, sphere, cylinder, axis and prescription date. |

How WellPocket uses the responses
- Patient record — Displays information in labeled, collapsible sections.
- Resource relationships — Uses the selected patient ID to retrieve related records and matches device references to device information.
- PocketCards — Allows patients to select eligible records and bundle them into cards for different care settings.
- Missing information — Displays messages when records are unavailable or requests fail.
- Display settings — Supports high contrast, large text and zoom.

## Requirement 3: SMART workflow and settings

| Component | Included in WellPocket | 
| --- | --- |
| **Launch Type** | The launch page starts the SMART Health IT R4 patient standalone workflow. The sandbox guides patient sign-in and returns the browser to the app, where the FHIR client loads the selected record. The FHIR server URL (iss) is supplied directly by the app's launch configuration/page, and the patient launch context is returned after the user signs in and picks a synthetic patient in the SMART Health IT R4 sandbox.|
| **FHIR server base URL (iss)**| sandboxIss is https://launch.smarthealthit.org/v/r4/sim/. |
| **Client ID** | The WellPocket application is identified as a public client to the authorization server. ID: my_web_app. Because it is a public client, the sandbox does not require a client secret. |
| **Scopes** | "launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read patient/Condition.read patient/MedicationRequest.read patient/DeviceUseStatement.read patient/Device.read patient/Flag.read". These scopes let the app populate About Me, Patient Flags, Mobility Aids and Devices, Conditions and Allergies, and Active Prescriptions. Granted scopes may differ from requested scopes if the user or authorization server denies or narrows them during consent, which is why the app distinguishes failed searches from empty results. |
| **Redirect URI** | After authorization in the sandbox, the browser returns to index.html (the main patient screen and launch return page). This URL must exactly match the registered configuration so the authorization server does not redirect the authorization code to an untrusted destination. |
| **Starting Authorization** | Launch.html calls FHIR.oauth2.authorize({ iss, clientId, scope, redirectUri }). It saves OAuth state in browser storage, and redirects the browser to the SMART Health IT R4 sandbox authorization server. |
| **Completing authorization** | Called in assets/js/app.js when the sandbox redirects back to index.html. It handles the authorization callback, exchanges the authorization code for an access token, and returns the initialized client object. FHIR.oauth2.ready() |

The app uses the JavaScript `fhirclient` SDK version 3.0.1. Reviewers using the published launch page do not need to enter a client secret or other application credentials.

## Requirement 4: Accurate and understandable information

**How is information presented to the intended user?** The app groups information under labeled sections with icons and provides large text, zoom, and high contrast options.

**What happens when information is missing or unavailable?** Missing fields may be shown as **Not recorded**. Empty results are described as no active records recorded; failed requests have separate messages where possible.

**What are some limitations?** These messages describe the data returned by the sandbox, not a guarantee that a patient has no relevant condition or allergy. Searches request up to 100 entries per resource type, so larger records may be incomplete.

## Requirement 5: Responsible development

### Synthetic data

WellPocket is configured to use the SMART Health IT R4 sandbox for the reviewer workflow. Select a synthetic patient for demonstrations and use fictional details in PocketCards.

### Secret protection

The README and its launch steps contain no access tokens, passwords or application secrets. The public sandbox workflow does not require reviewers to enter an application secret. Credential handling across the entire repository has not been independently verified.

### Limitations

- WellPocket displays data returned by the sandbox. Missing or incomplete records can leave sections empty, and a failed request may leave a section unavailable.
- The app filters for current records and requests up to 100 entries per resource search. It does not load additional pages of results.
- PocketCards are saved in the current browser. A shared QR code contains a copy of the card, which anyone with the code can read. Later edits do not update that copy.
- WellPocket is a demonstration and cannot establish that the displayed record is complete or clinically current.

## Requirement 6: Kill the Clipboard

PocketCards support the “Kill the Clipboard” goal by letting patients create a digital summary of accommodations for a specific care setting. Each card can include selected accommodations and additional details in the form of free-text. Anyone who scans the QR code, which contains different data depending on the PocketCard the patient is actively viewing, is able to view all accommodations from their mobile device without any personally identifying data attached.

While there is still a print function in the menu, this can reduce the need to use physical paper to share accommodations. The code should only be shared with someone who needs see the card. A shared copy reflects the card when the code was generated.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | App markup and OAuth callback target. |
| `assets/css/app.css` | Shared patient-view styles. |
| `assets/js/app.js` | OAuth callback, FHIR requests, and record rendering. |
| `launch.html` | Starts the patient-standalone SMART launch. |
| `assets/js/launch.js` | Configures the sandbox and starts OAuth. |
| `launch/launch.html` | Opens the sandbox patient browser for selecting a synthetic patient. |
| `assets/css/patient-picker.css` | Picker page styles. |
| `assets/js/patient-picker.js` | Patient selection and SMART launch. |
| `health.html` | Static hosting smoke check. |
| `.nojekyll` | Serves repository files as-is on GitHub Pages. |

