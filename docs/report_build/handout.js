const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  VerticalAlign, TableLayoutType, LevelFormat, Footer, PageNumber,
} = require("docx");

const FONT = "Calibri";

function T(text, opts = {}) {
  const { bold, italic, size = 20, color, align = AlignmentType.JUSTIFIED, spacing = { after: 120 } } = opts;
  return new Paragraph({ alignment: align, spacing, children: [new TextRun({ text, bold, italic, size, font: FONT, color })] });
}
function H1(text, pageBreakBefore = false) {
  return new Paragraph({
    pageBreakBefore,
    spacing: { before: 200, after: 100 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: "7A1F1F" } },
    children: [new TextRun({ text, bold: true, size: 26, font: FONT, color: "7A1F1F" })],
  });
}
function H2(text) {
  return new Paragraph({
    spacing: { before: 140, after: 70 },
    children: [new TextRun({ text, bold: true, size: 21, font: FONT, color: "2E5090" })],
  });
}
function Bullet(text) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    spacing: { after: 60 },
    children: [new TextRun({ text, size: 20, font: FONT })],
  });
}
function cellBorder() { const b = { style: BorderStyle.SINGLE, size: 4, color: "999999" }; return { top: b, bottom: b, left: b, right: b }; }
function HCell(text, width) {
  return new TableCell({ width: { size: width, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: "7A1F1F" },
    verticalAlign: VerticalAlign.CENTER, borders: cellBorder(), margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text, bold: true, color: "FFFFFF", size: 17, font: FONT })] })] });
}
function BCell(text, width, opts = {}) {
  return new TableCell({ width: { size: width, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER, borders: cellBorder(),
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ alignment: opts.align || AlignmentType.CENTER, children: [new TextRun({ text, size: 17, font: FONT, bold: opts.bold })] })] });
}
function DataTable(widths, header, rows) {
  return new Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    columnWidths: widths, layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({ children: header.map((h, i) => HCell(h, widths[i])) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => BCell(c, widths[i])) })),
    ],
  });
}

const perf = [
  ["CatBoost (deployed)", "96.43%", "0.9780", "0.9500", "0.9638", "0.9936"],
  ["Extra Trees", "96.63%", "0.9794", "0.9527", "0.9659", "0.9931"],
  ["XGBoost", "96.33%", "0.9696", "0.9567", "0.9631", "0.9937"],
  ["LightGBM", "96.17%", "0.9682", "0.9547", "0.9614", "0.9940"],
  ["Random Forest", "96.07%", "0.9675", "0.9533", "0.9604", "0.9928"],
];

const doc = new Document({
  numbering: { config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 380, hanging: 200 } } } }] },
  ] },
  styles: { default: { document: { run: { font: FONT, size: 20 } } } },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 720, bottom: 720, left: 900, right: 900 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 })] })] }) },
    children: [
      // ---------- Header ----------
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 },
        children: [new TextRun({ text: "JSS ACADEMY OF TECHNICAL EDUCATION, BENGALURU", bold: true, size: 20, font: FONT, color: "7A1F1F" })] }),
      T("Department of Information Science and Engineering  \u2014  VTU Major Project Phase-II (BIS786), 2026-2027", { align: AlignmentType.CENTER, size: 16, italic: true, spacing: { after: 160 } }),

      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 },
        children: [new TextRun({ text: "FLOOD INTELLIGENCE SYSTEM", bold: true, size: 34, font: FONT, color: "7A1F1F" })] }),
      T("A Machine-Learning-Driven Flood Prediction and Optimized Emergency Resource Allocation System", { align: AlignmentType.CENTER, italic: true, size: 20, spacing: { after: 100 } }),

      T("Team: Bhavana S (1JS23IS029)  \u00b7  Harsha J (1JS23IS052)  \u00b7  Goutham RT (1JS23IS122)  \u00b7  Pranav G S (1JS23IS115)", { align: AlignmentType.CENTER, size: 18 }),
      T("Guide: Dr. Nagashree S, Assistant Professor, Dept. of ISE, JSSATE Bengaluru", { align: AlignmentType.CENTER, size: 18, spacing: { after: 140 } }),

      // ---------- Abstract ----------
      H1("Abstract"),
      T("Floods are among the most destructive natural disasters in India, causing loss of life, damage to infrastructure and agriculture, and heavy economic losses. Traditional flood prediction relies on hydrological and statistical models and manual monitoring, which find it difficult to capture the non-linear interaction of climatic, geographical and human-related factors. This project presents the Flood Intelligence System, a machine-learning framework that predicts flood probability and links that prediction directly to the allocation of rescue resources \u2014 closing the gap between \u201cpredicting risk\u201d and \u201cacting on it\u201d that exists in most academic flood-prediction prototypes."),
      T("Five tree-based machine learning models \u2014 CatBoost, XGBoost, LightGBM, Extra Trees and Random Forest \u2014 are trained on a dataset of 15,000 records with 15 environmental, geographical and human-related features to classify each region as Flood or No Flood. All five reach 96.07\u201396.63% accuracy and \u22480.993\u20130.994 ROC-AUC on a balanced, held-out test set of 3,000 records. CatBoost is deployed in a web dashboard for real-time risk assessment, and its live flood probability is blended with a rule-based composite risk score into one final risk score, which is passed to a resource-allocation engine using Mixed-Integer Linear Programming (with a Greedy fallback) and Dijkstra's shortest-path algorithm to assign rescue resources and find efficient routes to affected zones."),

      // ---------- Problem & Objectives ----------
      H1("Problem Statement"),
      T("Emergency responders often cannot tell early which zones are most at risk of flooding, or how to route scarce rescue resources (boats, medical teams, relief kits, water pumps) to them efficiently once a flood begins to develop. Existing flood-prediction systems typically stop at producing a probability, with no connection to the resource-planning decisions that actually save lives."),

      H1("Objectives"),
      Bullet("Train and rigorously compare multiple ML models that classify a region as Flood / No Flood from 15 weather, river, terrain and land-use features."),
      Bullet("Deploy the best-performing model behind a live API and dashboard that returns a confidence score for any input, in real time."),
      Bullet("Connect the model's live flood probability to a resource-allocation engine that computes which depot should send what resource, in what quantity, to each flood zone."),
      Bullet("Compute efficient depot-to-zone routes and ETAs, and visualize risk levels, dispatches and routes on a live GIS-based simulation dashboard."),

      // ---------- System Architecture ----------
      H1("System Architecture"),
      T("The system has two cooperating halves. The prediction half takes the 15 input features (collected from the user, or supplied by simulated live sensor telemetry) and returns a Flood / No Flood class with a confidence score, through a FastAPI backend serving a trained CatBoost model. The resource-allocation half takes each zone's live risk \u2014 now a genuine blend of that ML confidence and a rule-based composite score \u2014 and produces an optimized dispatch-and-routing plan, shown on a React + Leaflet GIS dashboard. The two halves are linked through the risk-scoring engine described in the \u201cML-Integrated Risk Scoring\u201d section below."),

      H1("Dataset"),
      T("15,000 records, 15 input features (13 numerical: Rainfall, Humidity, Temperature, River Level, River Discharge, Soil Moisture, Elevation, Slope, Drainage Capacity, Urbanization, Deforestation, Population Density, Historical Floods; 2 categorical: Soil Type, Land Cover) and a binary Flood / No Flood label. The data is split 80:20 into 12,000 training and 3,000 test records, with the test set balanced at 1,500 Flood and 1,500 No Flood."),

      // ---------- ML Models ----------
      H1("Machine Learning Models"),
      T("Five tree-based ensembles were trained and compared on identical data: CatBoost (ordered boosting and native categorical handling), XGBoost (regularized, second-order gradient boosting), LightGBM (histogram-based, leaf-wise growth for speed), Extra Trees (randomized, no-bootstrap ensemble averaging) and Random Forest (bootstrap-sampled ensemble averaging, the simplest baseline)."),
      DataTable([2600, 1500, 1500, 1500, 1500, 1500],
        ["Model", "Accuracy", "Precision", "Recall", "F1-score", "ROC-AUC"], perf),
      T("All five models cluster tightly between 96.07% and 96.63% accuracy. Extra Trees gives the highest accuracy and F1-score; CatBoost, with 96.43% accuracy and the native ability to use the two categorical features directly, was selected for deployment.", { spacing: { before: 60, after: 100 } }),

      // ---------- Resource Allocation ----------
      H1("Resource Allocation Module"),
      T("Kerala is modelled as 8 zones (Kasaragod, Kannur, Wayanad, Malappuram, Kozhikode, Thrissur, Ernakulam, South Kerala) served by 4 depots (Kochi, Kozhikode, Thrissur, Trivandrum) holding a combined 105 rescue boats, 95 medical teams, 9,500 relief kits and 60 water pumps."),
      H2("Composite Risk Score"),
      T("R = w1\u00b7WL + w2\u00b7RF + w3\u00b7RR + w4\u00b7V, combining each zone's water level (relative to its own flood stage), rainfall intensity, rate of rise and vulnerability (population and elevation) into a 0\u20131 score, classified as Low / Medium / Critical."),
      H2("Demand Estimation"),
      T("D(z, r) = Population at risk(z) \u00d7 demand rate(r) \u00d7 severity factor(R) \u2014 estimates how many units of each resource a zone needs, scaled up for Critical zones."),
      H2("Optimized Allocation \u2014 MILP (primary) and Greedy (fallback)"),
      T("A Mixed-Integer Linear Program (solved with PuLP + the CBC branch-and-cut solver) minimizes a weighted sum of unmet demand (penalized more heavily for Critical zones) and total travel time, subject to each depot's stock limits \u2014 giving a globally optimal allocation across all zones, depots and resources at once. If the solver is unavailable, a Greedy algorithm serves zones in order of risk, nearest depot first, as a fast fallback."),
      H2("Routing \u2014 Dijkstra's Algorithm"),
      T("The road network (depots, zones, junctions) is modelled as a weighted graph in NetworkX; Dijkstra's shortest-path algorithm computes the minimum-travel-time route and ETA from every depot to every zone, feeding both the MILP's travel-time cost and the ETA shown on the dashboard."),

      // ---------- ML Integration ----------
      H1("ML-Integrated Risk Scoring \u2014 Our Key Contribution"),
      T("In the original resource-allocation prototype, the composite risk score was computed purely from rule-based telemetry, with no connection to the trained flood-prediction model. This project closes that gap: at every simulation step, each zone's live sensor data is fed through the deployed CatBoost model to get an ML flood probability, which is blended with the rule-based score as final_risk = 0.6 \u00d7 ml_risk + 0.4 \u00d7 rule_based_risk. This blended score \u2014 not a disconnected rule-based number \u2014 is what is thresholded into severity and passed to the MILP solver, and it is shown live, per zone, in a dedicated \u201cML Model\u201d dashboard tab alongside a what-if prediction tool."),

      // ---------- Dashboard ----------
      H1("GIS Dashboard"),
      T("A single-screen React dashboard shows: summary cards (zones, people at risk, critical zones, active dispatches, weather); a satellite map with zone markers, depots and animated dispatch routes with ETA; a risk legend and per-zone detail panel; live and historical risk charts; a resource-dispatch progress panel; a simulation timeline with scenario selection (e.g. Normal Storm, Cloudburst), play/pause and speed control; and a Reports tab that exports a full text summary of the current simulation state."),

      // ---------- Tech Stack ----------
      H1("Tools and Technologies"),
      T("Python, scikit-learn, CatBoost, XGBoost, LightGBM  \u00b7  FastAPI (backend API)  \u00b7  React + Vite + Tailwind CSS, Recharts, React-Leaflet (dashboard)  \u00b7  PuLP / CBC (optimization)  \u00b7  NetworkX (routing graph)"),

      // ---------- Conclusion ----------
      H1("Conclusion and Future Scope"),
      T("The system demonstrates a complete pipeline from weather and terrain data, through a validated flood-risk prediction, to an optimized, routed emergency-dispatch plan \u2014 directly addressing the disconnect, present in many flood-prediction prototypes, between predicting risk and acting on it. Future work includes real IoT sensor feeds and live weather-API integration as a required input, LSTM-based time-series forecasting, satellite imagery for region-level flood mapping, SHAP-based explainability for individual predictions, and deployment as a validated web/mobile alert system on real regional Indian flood data."),
    ],
  }],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(__dirname + "/Project_Handout.docx", buf);
  console.log("DONE: Project_Handout.docx written, " + buf.length + " bytes");
}).catch((e) => { console.error("BUILD FAILED:", e); process.exit(1); });
