<div align="center">

# 🏥 SHA/NHIF Claims Pre-Check Visualizer

**Interactive web simulator and clinical documentation for automated Kenyan healthcare claims auditing powered by n8n & Gemini AI.**

![n8n](https://img.shields.io/badge/n8n-Workflow-EA4B71?style=flat-square&logo=n8n&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-AI_Auditor-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![Healthcare](https://img.shields.io/badge/Kenya-SHA%20%2F%20NHIF-009688?style=flat-square)

</div>

An interactive companion frontend and technical specification for catching **Social Health Authority (SHA)** claim errors *before* portal submission — reducing delayed reimbursements and manual rejection loops in Kenyan healthcare facilities.

---

## ✨ What's Included

- **Interactive Pipeline Visualizer (`index.html`, `app.js`, `style.css`)** — Watch validation, AI reasoning, routing, logging, and simulated SMS alert nodes light up step-by-step.
- **Clinical & Technical Documentation (`documentation.md`)** — Real-world Kenyan claims workflow analysis, ICD-10 / facility-tier (Levels 2–6) rules table, and the structured Gemini auditor prompt schema.
- **Exportable n8n Workflow (`sha_claims_precheck_workflow.json`)** — Pre-built workflow definition ready to import into a local or self-hosted n8n instance.

## 🔗 Companion Repository

Looking for the runnable n8n server setup, rules JSON, and non-technical walkthrough?
See **[muup/n8n-project](https://github.com/muup/n8n-project)**.

## 🚀 Getting Started

Open `index.html` directly in your browser (or serve it locally), select a preset claim scenario or enter custom values, and click **Run Pre-Check Workflow**.

> Full clinical context, benefit package reference rules, and prompt details live in [documentation.md](./documentation.md).
