# SHA/NHIF Claims Pre-Check: Technical & Clinical Documentation

## 1. Clinical Context & Existing Manual Claims Process

In Kenyan healthcare facilities (dispensaries, health centres, county referral, and national referral hospitals), claims management is one of the most resource-intensive administrative functions. With the transition from NHIF (National Hospital Insurance Fund) to SHA (Social Health Authority), claims processing rules have become highly structured around **facility levels (Levels 2-6)**, **ICD-10 diagnostic coding**, and **specific benefit package ceilings**.

### The Manual Claims Flow (A Day in the Life of a Claims Officer)
1. **Discharge/Service Point**: The patient receives care (e.g., consultation, lab tests, medication, or dialysis). The clinician writes notes in a paper chart or enters details in a local Hospital Management System (HMS).
2. **Coding and Compilation**: The claims officer or coding clerk manually retrieves the billing sheet. They must match the clinician's diagnosis (e.g., "Severe malaria") to its exact ICD-10 code (e.g., `B50.9` for Plasmodium falciparum malaria, unspecified).
3. **Benefit Rules Checking**:
   - The claims officer cross-checks the claim details against a printed or digital copy of the **SHA Benefits Package Guide**.
   - *Example Check 1*: "Is this a Level 4 facility? If yes, can we bill Outpatient Consultations directly without a referral from a Level 2 or 3 dispensary?" (Answer: No, referrals are mandatory for general outpatient consults at Level 4+ unless it is an emergency).
   - *Example Check 2*: "Does this specialist visit require Pre-Authorization?" (Answer: Yes, specialist reviews, oncology sessions, and high-tech imaging like CT/MRI need active SHA pre-auth).
   - *Example Check 3*: "Has this patient reached their frequency cap?" (e.g., Haemodialysis is limited to 2 sessions per week under standard renal packages).
4. **Submission**: The claim is manually uploaded to the SHA Claims Portal.
5. **Rejection Loop (The Bottleneck)**:
   - If a rule was breached (e.g., missing pre-auth code, incorrect facility tier code, or exceeding cost limits), the SHA portal will reject the claim.
   - Rejections are often not communicated immediately. They can take weeks to bounce.
   - When a claim bounces, the facility faces delayed cash flow. Staff must review the paper files, correct the error (which sometimes requires chasing down the clinician for documentation), and re-submit.

---

## 2. Automated Claims Pre-Check Solution

This system introduces an **automated pre-check pipeline** that runs *before* submission to the official portal. It serves as an early-warning system to catch errors at the point of billing rather than weeks later.

### Workflow Architecture
The workflow runs on **n8n**, integrating an LLM (Gemini via AI Studio) as a cognitive reasoning engine to analyze claims against a curated reference set of SHA Benefits Rules.

```mermaid
graph TD
    A[Trigger: HMS Webhook or Claims Form] --> B[Basic Validation Node: Required fields & data types]
    B --> C{Validation Check}
    C -- Fails --> D[Route to Claims Officer Review Queue]
    C -- Passes --> E[AI Reasoning Node: Gemini evaluates claim + SHA Rules]
    E --> F{AI Approval Assessment}
    F -- Approved --> G[Log to Claims Tracker Sheet & Status: APPROVED]
    F -- Flagged/Rejected --> H[Log to Claims Tracker Sheet & Status: FLAGGED]
    H --> I[Send SMS Notification to Claims Officer via MSpace Gateway]
    I --> D
```

---

## 3. Representative SHA Benefit Rules Reference

To demonstrate the system's reasoning capabilities, we have hand-encoded a representative subset of SHA Benefits rules:

| Package / Service | ICD-10 Codes | Facility Level | Limit / Cap | Pre-Auth Required? | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Outpatient Consult** | General (e.g., `Z00.0`) | Level 2 & 3 | KES 1,500 / visit | No | Covered at Level 4+ *only* with referral letter. |
| **Malaria Care** | `B50.0` to `B54` | Levels 2 - 6 | KES 2,000 max cost | No | Diagnosis must be supported by mRDT or blood smear procedure. |
| **Specialist Consult** | Speciality (e.g., `Z01.8`) | Levels 4 - 6 | KES 4,000 / visit | **Yes** | Requires an approved SHA Pre-Auth code. |
| **Haemodialysis** | `N18.5` (End-stage renal) | Levels 4 - 6 | KES 9,500 / session | No | Capped at **2 sessions per week** per patient ID. |
| **Normal Delivery** | `O80` | Levels 3 - 5 | KES 10,000 max cost | No | Capped at Level 3-5. Level 6 is reserved for high-risk deliveries. |
| **Oncology (Chemo)** | `C00` to `C97` (Cancer) | Levels 5 & 6 | KES 25,000 / cycle | **Yes** | Requires pre-auth and active oncology referral plan. |

---

## 4. How the AI Evaluates Claims

Rather than building a hardcoded rules engine with hundreds of rigid `if/else` statements in code (which fail to capture nuanced clinico-administrative notes), the workflow passes the claim details and the rules reference sheet as context to **Gemini**.

### The Gemini Prompt Template
```text
You are an expert SHA (Social Health Authority) Medical Auditor.
Analyze the following claim against the provided SHA Benefits rules reference.

---
SHA RULES REFERENCE:
[Insert Rules Reference JSON]
---

CLAIM DETAILS:
- Patient ID: {{ $json.patientId }}
- Age / Gender: {{ $json.patientAge }} / {{ $json.patientGender }}
- Facility Level: {{ $json.facilityLevel }}
- Diagnosis (ICD-10): {{ $json.diagnosis }} ({{ $json.icdCode }})
- Procedure/Service: {{ $json.procedure }}
- Total Cost: KES {{ $json.cost }}
- Pre-Auth Code: {{ $json.preAuthCode }}
- Claims History (Recent visits): {{ $json.recentVisits }}
---

Output a JSON object matching this schema exactly:
{
  "likely_approved": boolean,
  "status_code": "APPROVED" | "FLAGGED_REJECTION" | "INSUFFICIENT_DATA",
  "reason": "String detailing why it is approved or what rule was violated",
  "suggested_fix": "Clear, actionable step for the claims officer to resolve the issue"
}
```

---

## 5. Live Demo Application

The companion web application provides a full interactive visualizer for this workflow. 
1. Open the [index.html](file:///c:/Users/user/Desktop/sha%20sha/index.html) file in a browser.
2. Select one of the pre-configured test cases (or enter your own custom values).
3. Click **"Run Pre-Check Workflow"**.
4. Watch the pipeline nodes light up sequentially as validation, AI reasoning, routing, and logging steps execute.
5. Review the evaluated outputs in the live dashboard log and the simulated SMS device notifications.
