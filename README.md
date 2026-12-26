# SmartUI-QA

## Optional local project scan (development only)

Start the application you want to test (for example, `http://localhost:5173`) separately. In the SmartUI-QA directory, use PowerShell to enable the scanner for that exact origin:

```powershell
$env:SMARTUI_LOCAL_TARGET="http://localhost:5173"
npm run dev
```

Open SmartUI QA at `http://127.0.0.1:8443` (or its configured development port). On Projects, select your archive if desired, enter the running localhost URL, and click **Scan localhost**. The scanner uses an installed Chrome or Microsoft Edge in a temporary browser profile. `SMARTUI_BROWSER_PATH` can specify the installed browser executable if needed. Node 22 or newer is required. Do not use the publicly hosted preview for local scanning.

The worker is disabled unless explicitly configured. It accepts only the configured HTTP loopback origin from the local SmartUI development server. It attempts to restrict browser traffic to same-origin read requests, masks editable fields in screenshots, and does not install, extract, or execute uploaded archives. HTTPS and live public scanning are not enabled by this worker. It inspects the entered page at 390×844, 768×1024 and 1440×900, not every route or task journey. Geometry-based overlap, clipping, overflow and page errors are candidates for human verification, not AI-certified defects; blocked external assets may change rendering. Screenshots are returned to the Projects view and are not persisted by the worker. Use only non-sensitive, authorized test content. Installed browsers may have their own background services or telemetry; verify your local browser/network settings before running automated capture. Manual screenshot import remains available.
