const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  ImageRun, PageBreak, TableOfContents, LevelFormat, Header, Footer,
  PageNumber, NumberFormat, VerticalAlign, TabStopType, TabStopPosition,
} = require("docx");

// ---------- helpers ----------
const FONT = "Times New Roman";

function P(text, opts = {}) {
  const { bold, italic, size = 24, align = AlignmentType.JUSTIFIED, spacing = { after: 180 }, color } = opts;
  return new Paragraph({
    alignment: align,
    spacing,
    children: [new TextRun({ text, bold, italic, size, font: FONT, color })],
  });
}

function Lead(label, text, opts = {}) {
  const { size = 24 } = opts;
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 180 },
    children: [
      new TextRun({ text: label + " ", bold: true, size, font: FONT }),
      new TextRun({ text, size, font: FONT }),
    ],
  });
}

function H1(text, opts = {}) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    pageBreakBefore: opts.pageBreakBefore !== false,
    spacing: { before: 240, after: 200 },
    children: [new TextRun({ text, bold: true, size: 32, font: FONT })],
  });
}
function H2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 160 },
    children: [new TextRun({ text, bold: true, size: 28, font: FONT })],
  });
}
function H3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 120 },
    children: [new TextRun({ text, bold: true, size: 24, font: FONT })],
  });
}

function Bullet(text) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    spacing: { after: 120 },
    children: [new TextRun({ text, size: 24, font: FONT })],
  });
}
function NumItem(text) {
  return new Paragraph({
    numbering: { reference: "numbered", level: 0 },
    spacing: { after: 120 },
    children: [new TextRun({ text, size: 24, font: FONT })],
  });
}

function Caption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 240 },
    children: [new TextRun({ text, bold: true, italic: true, size: 22, font: FONT })],
  });
}

function cellBorder() {
  const b = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
  return { top: b, bottom: b, left: b, right: b };
}

function HCell(text, width, opts = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, fill: "1F3864" },
    verticalAlign: VerticalAlign.CENTER,
    borders: cellBorder(),
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({
      alignment: opts.align || AlignmentType.CENTER,
      children: [new TextRun({ text, bold: true, color: "FFFFFF", size: 20, font: FONT })],
    })],
  });
}
function BCell(text, width, opts = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    shading: opts.fill ? { type: ShadingType.CLEAR, fill: opts.fill } : undefined,
    borders: cellBorder(),
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: Array.isArray(text) ? text : [new Paragraph({
      alignment: opts.align || AlignmentType.LEFT,
      children: [new TextRun({ text: String(text), size: 20, font: FONT, bold: opts.bold })],
    })],
  });
}

function DataTable(widths, headerRow, rows) {
  return new Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: headerRow.map((h, i) => HCell(h, widths[i])) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => {
        if (typeof c === "object" && c !== null && "text" in c) return BCell(c.text, widths[i], c);
        return BCell(c, widths[i]);
      }) })),
    ],
  });
}

function Img(path, w, h) {
  const data = fs.readFileSync(path);
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 60 },
    children: [new ImageRun({ type: "png", data, transformation: { width: w, height: h } })],
  });
}

const IMG = (f) => `C:/Final year project/flood-intelligence-advanced/docs/report_build/${f}`;

// ---------- cover / front matter ----------

const coverPage = [
  P("[ VTU crest — insert university logo image here ]", { align: AlignmentType.CENTER, italic: true, size: 20 }),
  new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "VISVESVARAYA TECHNOLOGICAL UNIVERSITY", bold: true, size: 32, font: FONT, color: "7A1F1F" })] }),
  P("Jnana Sangama, Belagavi - 590018, Karnataka, India", { align: AlignmentType.CENTER, bold: true, size: 20 }),
  P(" "),
  P("MAJOR PROJECT PHASE-II (BIS786) REPORT", { align: AlignmentType.CENTER, bold: true, size: 24 }),
  P("ON", { align: AlignmentType.CENTER, bold: true, size: 24 }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 },
    children: [new TextRun({ text: '"Flood Intelligence System"', bold: true, size: 32, font: FONT, color: "7A1F1F" })] }),
  P("Submitted in partial fulfillment of the requirements for the award of the degree of", { align: AlignmentType.CENTER, size: 22 }),
  P("BACHELOR OF ENGINEERING", { align: AlignmentType.CENTER, bold: true, size: 24 }),
  P("IN", { align: AlignmentType.CENTER, bold: true, size: 20 }),
  P("INFORMATION SCIENCE AND ENGINEERING", { align: AlignmentType.CENTER, bold: true, size: 26 }),
  P("For the Academic Year 2026-2027", { align: AlignmentType.CENTER, bold: true, size: 20 }),
  P(" "),
  P("Submitted by", { align: AlignmentType.CENTER, bold: true, size: 22 }),
  P("Bhavana S                1JS23IS029", { align: AlignmentType.CENTER, size: 22 }),
  P("Harsha J                  1JS23IS052", { align: AlignmentType.CENTER, size: 22 }),
  P("Goutham RT              1JS23IS122", { align: AlignmentType.CENTER, size: 22 }),
  P("Pranav G S               1JS23IS115", { align: AlignmentType.CENTER, size: 22 }),
  P(" "),
  P("Under the Guidance of", { align: AlignmentType.CENTER, bold: true, size: 22 }),
  P("Dr. Nagashree S", { align: AlignmentType.CENTER, bold: true, size: 22 }),
  P("Assistant Professor, Dept. of ISE, JSSATE, Bengaluru-560060", { align: AlignmentType.CENTER, size: 20 }),
  P(" "),
  P("[ JSSATE crest — insert department logo image here ]", { align: AlignmentType.CENTER, italic: true, size: 20 }),
  P("2026-2027", { align: AlignmentType.CENTER, bold: true, size: 22 }),
  P("DEPARTMENT OF INFORMATION SCIENCE AND ENGINEERING", { align: AlignmentType.CENTER, bold: true, size: 20 }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60 },
    children: [new TextRun({ text: "JSS ACADEMY OF TECHNICAL EDUCATION", bold: true, size: 28, font: FONT, color: "7A1F1F" })] }),
  P("JSS Campus, Dr. Vishnuvardhan Road, Bengaluru-560060", { align: AlignmentType.CENTER, size: 20 }),
  new Paragraph({ children: [new PageBreak()] }),
];

const certTable = new Table({
  width: { size: 9000, type: WidthType.DXA },
  columnWidths: [3000, 3000, 3000],
  rows: [
    new TableRow({ children: [
      HCell("Signature of the Guide", 3000), HCell("Signature of the HOD", 3000), HCell("Signature of the Principal", 3000),
    ] }),
    new TableRow({ children: [
      BCell(["Dr. Nagashree S", "Assistant Professor", "Dept. of ISE", "JSSATE, Bengaluru"].map(t => new Paragraph({ children: [new TextRun({ text: t, size: 20, font: FONT })] })), 3000),
      BCell(["Dr. Nagamani N Purohit", "Associate Professor & Head,", "Dept. of ISE, JSSATE,", "Bengaluru"].map(t => new Paragraph({ children: [new TextRun({ text: t, size: 20, font: FONT })] })), 3000),
      BCell(["Dr. P Mallu", "Principal,", "JSSATE, Bengaluru"].map(t => new Paragraph({ children: [new TextRun({ text: t, size: 20, font: FONT })] })), 3000),
    ] }),
  ],
});

const vivaTable = new Table({
  width: { size: 9000, type: WidthType.DXA },
  columnWidths: [6000, 3000],
  rows: [
    new TableRow({ children: [HCell("Name of the Examiner", 6000), HCell("Signature with Date", 3000)] }),
    new TableRow({ children: [BCell("1.", 6000), BCell(" ", 3000)] }),
    new TableRow({ children: [BCell("2.", 6000), BCell(" ", 3000)] }),
  ],
});

const certificatePage = [
  P("JSS MAHAVIDYAPEETHA, MYSURU", { align: AlignmentType.CENTER, bold: true, size: 22 }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "JSS ACADEMY OF TECHNICAL EDUCATION", bold: true, size: 28, font: FONT, color: "7A1F1F" })] }),
  P("JSS Campus, Dr. Vishnuvardhan Road, Bengaluru-560060", { align: AlignmentType.CENTER, size: 20 }),
  P("DEPARTMENT OF INFORMATION SCIENCE & ENGINEERING", { align: AlignmentType.CENTER, bold: true, size: 22 }),
  P(" "),
  P("CERTIFICATE", { align: AlignmentType.CENTER, bold: true, size: 30, color: "7A1F1F" }),
  P(" "),
  P('This is to certify that the Project Work Phase-II (BIS786) Report entitled "Flood Intelligence System" is a bonafide work carried out by Bhavana S (1JS23IS029), Harsha J (1JS23IS052), Goutham RT (1JS23IS122) and Pranav G S (1JS23IS115), in partial fulfillment for the award of the degree of Bachelor of Engineering in Information Science and Engineering of Visvesvaraya Technological University, Belagavi, during the year 2026-2027.'),
  P(" "),
  certTable,
  P(" "),
  Lead("External Viva", ""),
  vivaTable,
  new Paragraph({ children: [new PageBreak()] }),
];

const ackPage = [
  P("ACKNOWLEDGEMENT", { align: AlignmentType.CENTER, bold: true, size: 30, color: "7A1F1F" }),
  P(" "),
  P("The satisfaction and euphoria that accompany the successful completion of any task would be incomplete without the mention of the people who made it possible. With gratitude, we acknowledge all those whose guidance and encouragement crowned our effort with success."),
  P("First and foremost, we thank His Holiness Jagadguru Sri Shivarathri Deshikendra Mahaswamiji and Dr. P Mallu, Principal, JSSATE, Bengaluru, for providing an opportunity to carry out the Project Work Phase-II (BIS786) as a part of our curriculum in the partial fulfillment of the degree course."),
  P("We express our sincere gratitude to our beloved Head of the Department, Dr. Nagamani N Purohit, for her cooperation and encouragement at all moments. It is our pleasant duty to place on record our deepest sense of gratitude to our respected guide Dr. Nagashree S, Assistant Professor, Dept. of ISE, for her constant encouragement, valuable help and assistance in every possible way."),
  P("We are thankful to the Project Coordinators Dr. Sreenatha M, Associate Professor, Dr. Supriya B N, Associate Professor, and Mrs. Deepa Konnur, Asst. Professor, for their continuous cooperation and support. We also thank all ISE department teachers and non-teaching staff for their valuable guidance at all stages of our work."),
  P(" "),
  P("Bhavana S [1JS23IS029]", { align: AlignmentType.RIGHT }),
  P("Harsha J [1JS23IS052]", { align: AlignmentType.RIGHT }),
  P("Goutham RT [1JS23IS122]", { align: AlignmentType.RIGHT }),
  P("Pranav G S [1JS23IS115]", { align: AlignmentType.RIGHT }),
  new Paragraph({ children: [new PageBreak()] }),
];

const abstractPage = [
  P("ABSTRACT", { align: AlignmentType.CENTER, bold: true, size: 30, color: "7A1F1F" }),
  P(" "),
  P("Floods are among the most destructive natural disasters in India, causing loss of life, damage to infrastructure and agriculture, and heavy economic losses. Traditional flood prediction relies on hydrological and statistical models and manual monitoring, which find it difficult to capture the non-linear interaction of climatic, geographical and human-related factors. This project presents the Flood Intelligence System, a machine-learning framework that predicts flood probability and supports the allocation of rescue resources."),
  P("Five tree-based machine learning models — CatBoost, XGBoost, LightGBM, Extra Trees and Random Forest — are trained on a dataset of 15,000 records with 15 environmental, geographical and human-related features to classify each region as Flood or No Flood. The models are evaluated on a held-out test set of 3,000 records using accuracy, precision, recall, F1-score, ROC-AUC and confusion matrices. All five models reach an accuracy between 96.07% and 96.63%, and a ROC-AUC of about 0.99 to 0.994; CatBoost is deployed in a web dashboard for real-time risk assessment because it handles the two categorical features natively and gives the best balance of accuracy and precision among the three boosting models. The predicted flood probability from CatBoost is blended with a rule-based composite risk score (water level, rainfall intensity, rate of rise and zone vulnerability) into a single final risk score, which is then passed to a resource allocation module that uses Mixed-Integer Linear Programming (with a Greedy fallback) and Dijkstra's shortest-path algorithm to assign rescue resources and find efficient routes to affected regions, shelters and depots."),
  new Paragraph({ children: [new PageBreak()] }),
];

// ---------- TOC ----------
const tocPage = [
  P("TABLE OF CONTENTS", { align: AlignmentType.CENTER, bold: true, size: 30, color: "7A1F1F" }),
  P(" "),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
  P("(Right-click the table above and choose \u201cUpdate Field\u201d, or press Ctrl+A then F9 in Word, to refresh page numbers after editing.)", { italic: true, size: 18, align: AlignmentType.CENTER }),
  new Paragraph({ children: [new PageBreak()] }),
];

const lofRows = [
  ["3.1", "Architecture of the proposed Flood Intelligence System"],
  ["3.2", "CatBoost model diagram"],
  ["3.3", "XGBoost model diagram"],
  ["3.4", "Extra Trees model diagram"],
  ["3.5", "LightGBM model diagram"],
  ["3.6", "Random Forest model diagram"],
  ["4.1", "Confusion matrix of CatBoost"],
  ["4.2", "Confusion matrix of XGBoost"],
  ["4.3", "Confusion matrix of LightGBM"],
  ["4.4", "Confusion matrix of Extra Trees"],
  ["4.5", "Confusion matrix of Random Forest"],
  ["4.6", "ROC curve comparison (all five models)"],
  ["4.7", "Risk assessment input form"],
  ["4.8", "Prediction result: flood likely"],
  ["4.9", "Prediction result: no flood expected"],
  ["5.1", "Resource allocation workflow"],
  ["5.2", "Live sensor data page"],
  ["5.3", "Flood risk zones page at T+30"],
  ["5.4", "ML-integrated risk scoring: live per-zone ML probability vs. rule-based score"],
  ["5.5", "Dashboard at T+0 (initial condition)"],
  ["5.6", "Dashboard at T+30 (after the storm develops)"],
  ["5.7", "Resource allocation page"],
];
const lotRows = [
  ["2.1", "Literature survey: machine learning approaches"],
  ["2.2", "Literature survey: deep learning approaches"],
  ["3.1", "Description of dataset variables"],
  ["3.2", "Comparison of the five algorithms"],
  ["4.0", "Key hyperparameters of the models"],
  ["4.1", "Test-set performance of all models"],
  ["4.2", "Confusion matrix counts"],
  ["5.1", "Live sensor data at T+0"],
  ["5.2", "Zone-wise flood risk at T+30"],
  ["5.3", "Outcome of resource allocation at T+30"],
  ["5.4", "Sample dispatch routes and ETA at T+30"],
];

function listPage(title, rows) {
  return [
    P(title, { align: AlignmentType.CENTER, bold: true, size: 30, color: "7A1F1F" }),
    P(" "),
    DataTable([1500, 7500], [title.startsWith("LIST OF FIGURES") ? "Figure No." : "Table No.", "Name"],
      rows.map(([n, name]) => [n, name])),
    P("(Page references are omitted here; use Word\u2019s References \u2192 Insert Caption / Table of Figures once the document is paginated, to auto-generate page numbers.)", { italic: true, size: 18 }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

// =========================================================
// CHAPTER 1 — INTRODUCTION
// =========================================================
const ch1 = [
  H1("Chapter 1 — Introduction"),
  H2("1.1 Floods, Flood Regions in India, Flood Detection, Causes and Prevention"),
  P("A flood occurs when water overflows onto land that is normally dry. Floods affect human life, agriculture, transportation and infrastructure, and their frequency and intensity have increased because of climate change and rapid urbanization."),
  Lead("Flood-prone regions in India.", "India is one of the most flood-affected countries in the world. The Ganga-Brahmaputra-Meghna basin, covering Bihar, Uttar Pradesh, West Bengal and Assam, is the most flood-prone region. Coastal states such as Odisha, Andhra Pradesh, Tamil Nadu and Kerala face cyclone-driven and monsoon flooding. Peninsular rivers such as the Godavari, Krishna and Cauvery cause recurring floods in the south, and cities such as Mumbai, Chennai and Bengaluru suffer urban flooding because of poor drainage."),
  Lead("Flood detection.", "Flood detection identifies the onset or likelihood of flooding using rainfall gauges, river water-level sensors, satellite and remote-sensing imagery, and data-driven prediction models."),
  Lead("Causes.", "Heavy monsoon rainfall, river overflow, dam failure, cyclones, poor drainage, deforestation, siltation, encroachment of floodplains, wetland loss, unplanned urbanization and climate change."),
  Lead("Prevention.", "Early warning systems, improved drainage and river management, dam maintenance, afforestation, wetland conservation, land-use planning, and pre-positioned evacuation and rescue resources."),
  H3("1.1.1 Overview of Floods"),
  P("A flood is the overflow of water onto land that is normally dry. It happens when the volume of water entering a river, lake, coastal area or drainage system is greater than the volume that the system can carry or store. Floods are among the most frequent and most widespread natural hazards in the world. Unlike earthquakes, which strike without warning, a flood usually builds up over hours or days, which means that timely prediction and a well-prepared response can save many lives and reduce damage."),
  P("Floods are commonly grouped into the following types:"),
  Bullet("River (fluvial) floods: caused when a river receives more water than its channel can carry, usually after prolonged or intense rainfall in the catchment area or snowmelt. These floods spread over large areas and may last for days."),
  Bullet("Flash floods: sudden floods that develop within a few hours of intense rainfall, often in hilly or mountainous regions. They carry high-velocity water and debris and give very little warning time."),
  Bullet("Urban floods: caused when heavy rain falls on cities where concrete and asphalt prevent water from soaking into the ground and where drains are blocked or too small."),
  Bullet("Coastal floods: caused by storm surges, cyclones and high tides pushing seawater inland."),
  Bullet("Dam-break and reservoir floods: caused by failure of a dam or by sudden release of water from reservoirs during extreme inflow."),
  Bullet("Pluvial floods: caused by rainwater that cannot drain away and collects on the surface, independent of any river overflow."),
  H3("1.1.2 Impact of Floods in India"),
  P("India is one of the most flood-affected countries in the world. A large share of the country's geographical area is prone to floods, and the monsoon brings heavy rainfall to most of the country within a period of about four months. Every year floods damage houses, roads, bridges, power lines, crops and livestock, and displace large numbers of people. The impact of floods can be understood under the following heads:"),
  NumItem("Loss of life and health: drowning, injuries, and outbreaks of water-borne diseases such as cholera, typhoid and leptospirosis after the water recedes."),
  NumItem("Damage to agriculture: standing crops are destroyed, soil is eroded or covered with silt, and farmers lose their income for the season."),
  NumItem("Damage to infrastructure: roads, railways, bridges, power and communication networks are damaged, which also makes rescue work harder."),
  NumItem("Economic loss: repair costs, loss of business and relief spending put a heavy burden on both families and governments."),
  NumItem("Social impact: displacement, loss of livelihood, interruption of education and long-term psychological stress."),
  P("In recent years the problem has become more serious. Climate change is increasing the frequency of extreme rainfall events, while rapid urbanization, loss of wetlands and lakes, encroachment on floodplains and deforestation are reducing the natural ability of the land to absorb and carry water. Kerala, the region used for the resource allocation case study in this project, is a good example: heavy monsoon rainfall, steep Western Ghats slopes feeding short rivers, dense population and reservoir releases together make the state highly vulnerable to floods and landslides."),
  H3("1.1.3 Flood Detection and Early Warning"),
  P("Flood detection is the process of identifying the onset, location and severity of a flood, or the likelihood that one will occur. A complete flood early warning system has four linked parts:"),
  NumItem("Risk knowledge: understanding which areas are exposed and why, using terrain, land use, population and flood history."),
  NumItem("Monitoring and forecasting: collecting rainfall, river level, soil moisture and weather data and using models to forecast the flood."),
  NumItem("Warning dissemination: communicating the warning clearly and quickly to authorities and to the public."),
  NumItem("Response capability: having the people, equipment, shelters and routes ready to act on the warning."),
  P("Most research focuses on the second part, forecasting, and stops at the prediction. This project covers both the second and the fourth part: it predicts the flood risk with machine learning and then uses the risk to plan the allocation of rescue resources and the routes to reach the affected areas."),
  H3("1.1.4 Role of Machine Learning in Flood Prediction"),
  P("Machine learning is a branch of artificial intelligence in which a model learns patterns directly from data instead of being programmed with fixed rules. For flood prediction, the model is shown many past records, each describing the rainfall, river condition, terrain and human factors of a region together with whether a flood happened. From these examples it learns how the factors combine to cause floods, and it can then predict the outcome for a new region or a new situation. Machine learning has several advantages over traditional methods:"),
  Bullet("It can learn non-linear and interacting relationships, for example that heavy rainfall is far more dangerous when drainage capacity is low and urbanization is high."),
  Bullet("It needs no explicit physical equations or detailed channel surveys, only a well-prepared dataset."),
  Bullet("Once trained, a prediction takes milliseconds, so it can be used in real-time dashboards."),
  Bullet("It can include human-related factors such as population density, urbanization and deforestation along with natural factors."),
  Bullet("It can be retrained when new data becomes available, so it can be improved over time."),
  P("Tree-based models are especially suitable for this problem because the data is structured and tabular (each row is a region and each column is a factor). On such data, ensembles of decision trees such as gradient boosting machines and random-forest style methods usually perform as well as or better than deep neural networks, train much faster, need less data preparation and are easier to explain."),
  H3("1.1.5 Need for Linking Prediction with Resource Allocation"),
  P("A prediction by itself does not save lives. After a warning is issued, the authorities must decide how many rescue boats, medical teams, relief kits and water pumps to send to each area, from which depot, and along which road. These decisions are made under time pressure with limited stock. If they are made manually, resources may be sent to the wrong place, the nearest depot may run out, or the shortest road may be ignored. Optimization algorithms can solve this problem systematically. This is the reason why the Flood Intelligence System combines a prediction module with a resource allocation module."),
  H2("1.2 Traditional Methods of Flood Prediction"),
  H3("1.2.1 Hydrological and Hydraulic Models"),
  P("Physics-based models such as rainfall-runoff models, HEC-HMS and HEC-RAS simulate river flow and inundation from rainfall, terrain and channel data. They are accurate when carefully calibrated, but they require detailed field data and heavy computation."),
  H3("1.2.2 Statistical and Manual Monitoring Methods"),
  P("Statistical approaches such as regression and frequency analysis, together with gauge-based manual monitoring and warnings issued by authorities, rely on historical trends and human judgement."),
  H2("1.3 Gaps in Traditional Methods"),
  Bullet("They struggle with non-linear relationships among many factors such as urbanization, drainage and deforestation."),
  Bullet("They need extensive calibration and region-specific data, so they do not transfer easily between regions."),
  Bullet("They depend on manual monitoring and delayed communication, which shortens warning time."),
  Bullet("They rarely include human-related factors such as planning, encroachment and infrastructure quality."),
  Bullet("They are not linked to rescue resource allocation and route planning."),
  H3("1.3.1 Additional Gaps Addressed by the Proposed System"),
  Bullet("Most existing flood prediction studies stop at classification or regression accuracy and do not show how the prediction is used by emergency services."),
  Bullet("Many studies use a single algorithm, so the choice of model is not justified by comparison."),
  Bullet("Several studies are limited to one river basin, one city or rainfall-only input, which limits their use as general tools."),
  Bullet("Very few works provide a working dashboard that a non-technical officer can use."),
  Bullet("Resource allocation studies usually assume the risk level is known and do not connect it to a live predictive model."),
  P("The proposed system addresses these gaps by comparing five tree-based models on a 15-feature dataset, deploying the selected model in a dashboard, and passing its live predicted flood probability — blended with a rule-based composite score — to a resource allocation module that uses optimization and shortest-path algorithms (Section 5.3)."),
  H2("1.4 Problem Statement"),
  P("Flood disasters affect millions of people every year, yet traditional prediction methods are slow, data-hungry and unable to model the complex interaction of environmental and human factors. There is a need for an accurate, data-driven system that predicts flood probability in advance and connects the prediction with the efficient allocation of rescue resources. This project develops an ensemble of tree-based machine learning models for flood probability prediction and a resource allocation module for emergency response."),
  H2("1.5 Objectives"),
  NumItem("To preprocess and analyze a structured flood dataset of 15,000 records containing environmental, geographical and human-related factors."),
  NumItem("To build and evaluate CatBoost, XGBoost, LightGBM, Extra Trees and Random Forest models for flood / no-flood classification."),
  NumItem("To compare the models using accuracy, precision, recall, F1-score, ROC-AUC and confusion matrices, and to deploy the best-balanced model in a web dashboard for flood risk assessment."),
  NumItem("To allocate rescue resources and identify efficient routes using MILP/Greedy and Dijkstra's algorithms based on the live predicted risk, which blends the deployed model's flood probability with the rule-based composite score."),
  H2("1.6 Expected Outcome"),
  P("The system is expected to predict flood risk with high accuracy, identify the most influential factors, support timely risk-based decisions, improve the coordination of rescue resources and reduce response time and damage."),
  H2("1.7 Contribution"),
  Bullet("A comparative study of five tree-based models (CatBoost, XGBoost, LightGBM, Extra Trees, Random Forest) for flood classification on a 15,000-record dataset."),
  Bullet("A web dashboard that gives real-time flood / no-flood prediction with model confidence."),
  Bullet("Integration of the live prediction output with a resource allocation module based on MILP (with a Greedy fallback) and Dijkstra's algorithms, through a single blended risk score shared by both modules (Section 5.3)."),
];

// =========================================================
// CHAPTER 2 — LITERATURE SURVEY
// =========================================================
const lit1 = [
  ["1", "Machine Learning-Based Flood Risk Prediction [1]", "Random Forest with Pearson correlation", "Historical flood and environmental data", "R2 = 0.90, high accuracy", "Needs more real-time data"],
  ["2", "Flood Monitoring Using Machine Learning [2]", "Random Forest with satellite and weather data", "Satellite, hydrological and weather data", "Improved monitoring and risk detection", "No real-time IoT sensors"],
  ["3", "Flood Risk Prediction using Supervised and Unsupervised ML [3]", "Linear Regression, KNN, Naive Bayes, PCA", "Kaggle flood datasets", "Linear Regression best, R2 = 0.95", "Depends on dataset quality"],
  ["4", "Advanced Flood Risk Prediction Leveraging Geospatial Satellite Insights [5]", "GIS, remote sensing, ML", "Landsat, Sentinel data", "Accurate flood mapping and prediction", "Complex satellite data processing"],
  ["5", "Employing Machine Learning for Flood Prediction [6]", "Random Forest, LightGBM, XGBoost", "Meteorological and flood datasets", "XGBoost best, 91.42% accuracy", "Works mainly for urban regions"],
  ["6", "Enhancing flood risk assessment through ensemble learning and physical-based hydrological modeling [12]", "CatBoost, LightGBM and Random Forest for flood susceptibility mapping", "Vu Gia-Thu Bon basin, Vietnam (70/30 split)", "AUC: CatBoost 97.9%, LightGBM 99.5%, RF 99.5%", "Regional susceptibility maps, not real-time"],
  ["7", "Flood Susceptibility Assessment Using Multi-Tier Feature Selection and Ensemble Boosting Models [13]", "AdaBoost, CatBoost, LightGBM, XGBoost with SHAP", "Buz\u0103u River catchment, Romania", "CatBoost best (AUC 0.972), XGBoost close behind", "Single catchment"],
  ["8", "Flood risk mapping and performance efficiency evaluation of ML algorithms, northern Iran [14]", "RF, XGBoost, LightGBM, CatBoost, SVM", "Golestan Province, Iran", "XGBoost AUC 0.87, CatBoost 0.86, RF and LightGBM 0.85, SVM 0.82", "Moderate AUC; one mountainous region"],
  ["9", "Flood Prediction and Analysis on the Relevance of Features using Explainable AI [15]", "LR, KNN, Decision Tree, RF, SVM with explainable AI", "Kerala monthly rainfall, 1901-2021", "High accuracy for most models; Decision Tree 75%", "Rainfall-only features"],
  ["10", "Flood Prediction Using Machine Learning [16]", "KNN, XGBoost, deployed with Python and Flask", "Indian district rainfall data", "Predicts flood / no flood from rainfall range", "Rainfall-only input"],
];
const lit2 = [
  ["1", "Real Time and Smart Flood Prediction System using IoT and ML [4]", "IoT sensors with LSTM", "Rainfall, water level, humidity, soil moisture", "Real-time prediction, about 96% accuracy", "High hardware and maintenance cost"],
  ["2", "Stream-Flow Forecasting of Small Rivers Based on LSTM [17]", "LSTM compared with SVR and MLP", "Stream flow and rainfall station data", "LSTM improved small-river stream-flow forecasting over SVR and MLP", "Needs long time-series data"],
  ["3", "A Parsimonious Setup for Streamflow Forecasting using CNN-LSTM [18]", "CNN for spatial data combined with LSTM for sequences", "32 HUC8 basins in Nebraska, USA", "CNN-LSTM developed for streamflow time-series forecasting", "Needs long records per basin"],
  ["4", "Riverine Flood Prediction and Early Warning in Mountainous Regions using AI [19]", "SVR, XGBoost, ANN, LSTM, GRU", "Kabul River, satellite climate data", "LSTM best (R2 = 0.9619); XGBoost weakest (R2 = 0.9351)", "Regional, discharge forecasting"],
  ["5", "AIFL: Global Daily Streamflow Forecasting Using a Deterministic LSTM [20]", "LSTM pre-trained on ERA5-Land, fine-tuned on IFS", "18,588 basins (Caravan dataset)", "Global daily streamflow forecasting model", "Heavy data and compute needs"],
  ["6", "Dual-Stage Attention-Based LSTM Network for Multiple Time Steps Flood Forecasting [21]", "LSTM encoder-decoder with feedback and attention", "Three watersheds in China", "High accuracy and reliability for multi-step forecasts", "Needs observed gauge data"],
  ["7", "Water Preservation in Soan River Basin using Deep Learning Techniques [22]", "LSTM and CNN compared with LR, GBR, RF", "Soan River Basin streamflow and climate data", "LSTM outperformed the other models", "One river basin"],
  ["8", "Towards Operational Streamflow Forecasting in the Limpopo River Basin using LSTM [23]", "LSTM discharge forecasting", "Limpopo River Basin (data-limited region)", "Shows LSTM use for operational forecasting", "Data-limited basin"],
  ["9", "Fine Flood Forecasts: Incorporating local data into global models through fine-tuning [24]", "Fine-tuning of global LSTM models with local data", "Local gauged basins", "Local fine-tuning of global models", "Needs local data"],
  ["10", "Exploring the Applicability and Reliability of Machine Learning Tools in Streamflow Forecasting [25]", "LSTM networks under different input conditions", "Hydrological basin data", "LSTM often outperforms traditional hydrological models", "Sensitive to noisy inputs"],
];

const ch2 = [
  H1("Chapter 2 — Literature Survey"),
  H2("2.1 Machine Learning Approaches"),
  P("Machine learning models learn the relationship between flood-causing factors and flood outcomes from historical data. Table 2.1 summarizes the reviewed papers."),
  Caption("Table 2.1: Literature survey of machine learning approaches"),
  DataTable([500, 2600, 1900, 1700, 1700, 1600], ["Sl", "Paper", "Methodology", "Dataset", "Result", "Limitations"], lit1),
  H2("2.2 Deep Learning Approaches"),
  P("Deep learning models such as LSTM capture temporal patterns in rainfall and water-level series. Table 2.2 summarizes the reviewed papers."),
  Caption("Table 2.2: Literature survey of deep learning approaches"),
  DataTable([500, 2600, 1900, 1700, 1700, 1600], ["Sl", "Paper", "Methodology", "Dataset", "Result", "Limitations"], lit2),
  P("Summary of the survey. Tree-based and boosting models perform strongly on structured tabular flood data, whereas deep learning needs time-series sensor data and higher cost. Deep learning models need long time-series records from gauges and satellites, while tree-based models work directly on tabular risk factors and are easy to deploy. Most of the reviewed works use one or two models, focus on a single region, and do not connect prediction with resource allocation, which motivates the present work."),
];

fs.writeFileSync(__dirname + "/parts_1_2.json", JSON.stringify({ ok: true }));
module.exports = { P, Lead, H1, H2, H3, Bullet, NumItem, Caption, DataTable, Img, IMG,
  coverPage, certificatePage, ackPage, abstractPage, tocPage, listPage, lofRows, lotRows, ch1, ch2 };
