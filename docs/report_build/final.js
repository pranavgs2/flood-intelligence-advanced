const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  BorderStyle, LevelFormat, Footer, PageNumber, SectionType,
} = require("docx");
const M = require("./generate.js");
const { P, Lead, H1, H2, H3, Bullet, NumItem, Caption, DataTable, Img, IMG, pb, front, lof, lot, ch1, ch2 } = M;

// ============================================================
// CHAPTER 3 — System Design / Model Architecture
// ============================================================
const ch3 = [
  H1("Chapter 3 \u2014 Model Architecture"),
  H2("3.1 Architecture"),
  P("The preprocessed dataset is given to five tree-based models \u2014 CatBoost, XGBoost, LightGBM, Extra Trees and Random Forest \u2014 which are trained and evaluated in parallel on the same data split. Their performance is compared and the selected model (CatBoost) classifies each region as Flood or No Flood and gives a confidence value. The result is shown in a web dashboard and, in the final system, is also blended with a rule-based composite score and passed to the resource allocation module (Section 5.4)."),
  Caption("Figure 3.1: Architecture of the proposed Flood Intelligence System"),
  H3("3.1.1 Dataset"),
  P("What. The dataset contains 15,000 records. Each record has 15 input features describing the weather, river, terrain, land and human conditions of a region, and a binary target label: Flood or No Flood. Thirteen features are numerical and two (Soil Type and Land Cover) are categorical."),
  P("Why. These features cover the main natural and human causes of floods (rainfall, river conditions, soil, terrain, drainage, urbanization and deforestation), so the models can learn how they combine to produce flooding."),
  Caption("Table 3.1: Description of dataset variables"),
  DataTable([2200, 7160],
    ["Group", "Features"],
    [
      ["Weather", "Rainfall (mm), Humidity (%), Temperature (\u00b0C)"],
      ["River and soil", "River Level (m), River Discharge (m\u00b3/s), Soil Moisture (%), Soil Type (categorical)"],
      ["Terrain and drainage", "Elevation (m), Slope (\u00b0), Drainage Capacity (%)"],
      ["Human and land", "Urbanization (%), Deforestation (%), Population Density, Land Cover (categorical)"],
      ["History", "Historical Floods"],
      ["Target", "Flood / No Flood"],
    ]
  ),
  P("Preprocessing and split. The data is checked for missing values, the categorical features are encoded as required by each model, and the data is divided into training and test sets in an 80:20 ratio (12,000 training and 3,000 test records). The test set contains 3,000 records, with 1,500 Flood and 1,500 No Flood records, so it is balanced."),

  H2("3.2 Fundamentals Behind the Tree-Based Models"),
  H3("3.2.1 Classification"),
  P("Flood prediction in this project is a binary classification problem. Each region is described by a feature vector x of 15 values (rainfall, river level, river discharge, soil moisture, humidity, temperature, elevation, slope, drainage capacity, urbanization, deforestation, population density, historical floods, soil type and land cover). The model learns a function f(x) that outputs the probability that the region will flood, and a label is assigned by comparing this probability with a threshold, normally 0.5:"),
  P("Predicted class = Flood if P(Flood | x) \u2265 0.5, otherwise No Flood", { italic: true, align: AlignmentType.CENTER }),
  P("The confidence value shown in the dashboard is this probability. For example, an 80.05% confidence for a heavy-rainfall case means that the model estimated P(Flood) = 0.8005 for that specific input."),
  H3("3.2.2 Decision Tree"),
  P("A decision tree is the building block of all five models. It is a flowchart-like structure in which each internal node asks a yes or no question about one feature (for example, \u201cIs rainfall greater than 80 mm?\u201d), each branch is an answer, and each leaf holds a prediction. The tree is built by repeatedly choosing the feature and threshold that best separates the Flood records from the No Flood records. The quality of a split is measured by an impurity value. Two common measures are:"),
  Bullet("Gini impurity: G = 1 \u2212 \u03a3 (pi)\u00b2, where pi is the fraction of records of class i in the node. A node containing only one class has G = 0, and a node with an equal mix of Flood and No Flood has G = 0.5."),
  Bullet("Entropy: H = \u2212 \u03a3 pi log2(pi), which also equals 0 for a pure node and is largest for an equal mix."),
  P("The split that gives the largest reduction in impurity (the information gain) is selected. This is repeated for the child nodes until a stopping rule is met, such as a maximum depth or a minimum number of records in a leaf. A single deep tree can fit the training data very closely but performs poorly on new data. This is called overfitting, and it is the main weakness of a single tree. It is overcome by combining many trees into an ensemble."),
  H3("3.2.3 Ensemble Learning: Bagging and Boosting"),
  P("An ensemble combines many weak or moderately strong models into one stronger model. Two main strategies are used in this project."),
  Lead("Randomized averaging (used by Random Forest and Extra Trees).", "Many trees are trained independently, each with random choices in its construction, and their predictions are averaged or voted. Because the errors of individual trees are partly random and independent, averaging them cancels much of the noise. This mainly reduces variance."),
  Lead("Boosting (used by CatBoost, XGBoost and LightGBM).", "Trees are trained one after another. Each new tree is trained to correct the mistakes of the trees built before it. The final prediction is the sum of the outputs of all the trees, scaled by a learning rate. This mainly reduces bias, and with regularization it also controls variance."),
  H3("3.2.4 Gradient Boosting"),
  P("Gradient boosting is the mathematical framework behind CatBoost, XGBoost and LightGBM. The model is built in stages. Let Fm(x) be the model after m trees. It starts with a constant prediction F0(x) (for classification, the log-odds of the Flood class). At every stage:"),
  NumItem("Calculate the residual (more precisely, the negative gradient of the loss function) for every training record. For classification the loss is the log loss, L = \u2212 [ y log(p) + (1 \u2212 y) log(1 \u2212 p) ], where y is the true label and p is the predicted probability. The gradient tells the model in which direction each prediction must move to reduce the loss."),
  NumItem("Fit a new small decision tree hm(x) to these residuals."),
  NumItem("Update the model: Fm(x) = Fm\u22121(x) + \u03b7 \u00b7 hm(x), where \u03b7 is the learning rate (a small number such as 0.03 or 0.05)."),
  NumItem("Convert the final score to a probability with the sigmoid function: p = 1 / (1 + e^(\u2212F(x)))."),
  P("A small learning rate with many trees gives better generalization, because each tree makes only a small correction. This explains why the hyperparameters in Table 4.0 always include the number of trees and the learning rate."),

  H2("3.3 CatBoost in Detail"),
  P("CatBoost (Categorical Boosting) was developed by Yandex. It is a gradient boosting library designed to give high accuracy with little parameter tuning and to handle categorical features natively. Its important ideas are as follows."),
  Lead("1. Ordered target statistics for categorical features.", "In this dataset Soil Type and Land Cover are categorical. Many algorithms require one-hot encoding, which increases the number of columns, or label encoding, which creates a false numerical order. CatBoost instead replaces each category by a number calculated from the target values of the earlier records in a random permutation of the data. Because the value for a record uses only records that come before it, the record\u2019s own label is never used to encode itself. This avoids target leakage, a common cause of overfitting with categorical data."),
  Lead("2. Ordered boosting.", "In ordinary gradient boosting, the residuals for a record are computed using a model that was trained on that same record, which creates a small bias called prediction shift. CatBoost maintains several models trained on different permutations and computes the residual of each record using a model that has not seen that record. This gives more reliable gradients and reduces overfitting, especially on medium-sized datasets such as the 12,000-record training set used here."),
  Lead("3. Symmetric (oblivious) trees.", "In an oblivious tree, the same feature and threshold is used for all nodes at the same level. A tree of depth d therefore has exactly 2^d leaves and can be represented by d conditions. This structure acts as a regularizer, makes the model less likely to overfit, and makes prediction very fast, because the leaf index can be found by evaluating d comparisons."),
  Lead("4. Feature combinations.", "CatBoost can automatically combine categorical features (for example Soil Type with Land Cover) to find interactions that a single feature cannot show."),
  Caption("Figure 3.2: CatBoost model diagram"),
  P("Why CatBoost was selected for deployment. Among the three boosting models it gives the strongest precision, and it uses the categorical columns directly, requiring little preprocessing, while giving a probability output that is used as the confidence value in the dashboard."),

  H2("3.4 XGBoost in Detail"),
  P("XGBoost (Extreme Gradient Boosting) is an optimized and regularized implementation of gradient boosting that became very popular in data science competitions and industry. Its main features are listed below."),
  Lead("1. Regularized objective.", "XGBoost minimizes an objective that contains both the loss and a penalty for model complexity: Obj = \u03a3 L(yi, \u0177i) + \u03a3 \u03a9(fk), where \u03a9(f) = \u03b3T + \u00bd \u03bb \u03a3 (wj)\u00b2. Here T is the number of leaves in a tree, wj are the leaf weights, \u03b3 penalizes adding more leaves and \u03bb penalizes large leaf weights. This discourages complex trees and reduces overfitting."),
  Lead("2. Second-order optimization.", "XGBoost uses both the first derivative (gradient) and the second derivative (Hessian) of the loss. The second-order information gives a more accurate approximation of the loss, so each tree is fitted more precisely and training converges faster than with gradient information alone."),
  Lead("3. Split finding and sparsity awareness.", "The gain of a split is calculated from the gradient and Hessian sums of the left and right child nodes. A split is made only if the gain is greater than \u03b3. XGBoost learns a default direction for missing values at each node, so it handles missing data without special preprocessing."),
  Lead("4. Engineering efficiency.", "It uses parallel computation to evaluate split candidates, a cache-aware layout for data, and column and row subsampling (the subsample and colsample_bytree parameters), which add randomness and further reduce overfitting."),
  Caption("Figure 3.3: XGBoost model diagram"),
  P("Result in this project. XGBoost achieved the highest recall among the boosting models, meaning that of all the models compared it missed relatively few real floods, which is valuable in a warning system."),

  H2("3.5 LightGBM in Detail"),
  P("LightGBM (Light Gradient Boosting Machine) was developed by Microsoft to make gradient boosting faster and more memory-efficient on large datasets. Its special techniques are:"),
  Lead("1. Histogram-based splitting.", "Instead of testing every distinct value of a continuous feature as a possible split point, LightGBM first groups the values into a fixed number of bins (for example 255). Split search then needs to examine only the bin boundaries. This greatly reduces both computation time and memory use, and the small loss of precision acts as a mild regularizer."),
  Lead("2. Leaf-wise (best-first) tree growth.", "Most boosting libraries grow trees level-wise, splitting all the nodes at one depth before moving to the next. LightGBM always splits the leaf that gives the largest reduction in loss. This produces deeper, asymmetric trees that reach a lower loss with the same number of leaves, but they can overfit small datasets if the number of leaves is not limited. For this reason num_leaves and min_data_in_leaf are the most important parameters."),
  Lead("3. Gradient-based One-Side Sampling (GOSS).", "Records with large gradients (those that the current model predicts badly) contribute most to learning. GOSS keeps all of these records and randomly samples only a part of the records with small gradients, so that fewer records are processed in each iteration without much loss of accuracy."),
  Lead("4. Exclusive Feature Bundling (EFB).", "Features that are rarely non-zero at the same time are merged into a single feature, which reduces the number of columns for sparse data."),
  Caption("Figure 3.4: LightGBM model diagram"),
  P("Result in this project. LightGBM obtained a high ROC-AUC, showing that it ranks Flood records above No Flood records well over all thresholds, even though it trains fastest of the five models because of its leaf-wise, histogram-based growth strategy."),

  H2("3.6 Extra Trees in Detail"),
  P("Extra Trees (Extremely Randomized Trees) is an ensemble method proposed by Geurts, Ernst and Wehenkel. It is similar to Random Forest but adds more randomness. It differs from Random Forest in two ways:"),
  NumItem("No bootstrap sampling by default. Each tree is trained on the full training set rather than on a bootstrap sample."),
  NumItem("Random split thresholds. At each node, a random subset of features is considered, and for each of these features a threshold is drawn at random between the minimum and the maximum value of the feature in that node. The best of these random splits is used, instead of searching for the optimal threshold."),
  P("The final prediction is the average of the class probabilities of all the trees (majority voting). The extra randomness means that the individual trees are weaker and highly diverse, but their average has low variance. The method also trains faster than Random Forest because no threshold search is carried out."),
  Caption("Figure 3.5: Extra Trees model diagram"),
  P("Strengths. Fast training, parallel construction of trees, robustness to noise and irrelevant features, and good performance on datasets with many weak, interacting features. Result in this project. Extra Trees obtained the highest accuracy and F1-score of all five models, with the fewest false positives, suggesting that the relation between the features and the flood label in this dataset is smooth enough to be captured well by an averaged ensemble of randomized trees."),

  H2("3.7 Random Forest in Detail"),
  P("Random Forest, proposed by Breiman, is the ensemble that Extra Trees was built to extend. Unlike Extra Trees, it does use bootstrap sampling: each tree is trained on a bootstrap sample (a random sample, with replacement, of the same size as the training set), and at every split it searches for the best threshold of a random subset of features, rather than drawing the threshold at random. The final prediction is again the majority vote (or averaged probability) of all the trees."),
  P("In this project Random Forest is trained with 500 trees, no maximum depth limit, a minimum of 2 samples required to split a node, a minimum of 1 sample per leaf, and the 'sqrt' rule for the number of features considered at each split (see Table 4.0). Because each tree sees a different bootstrap sample and a different random subset of features, the ensemble reduces the variance of a single decision tree while keeping its low bias."),
  Caption("Figure 3.6: Random Forest model diagram"),
  P("Result in this project. Random Forest reaches the lowest accuracy and the most false positives of the five models, though the gap to the best model is only about half a percentage point, confirming that all five tree-based approaches are well suited to this tabular dataset. It is kept in the comparison as the simplest, most interpretable baseline, and its ROC curve (Figure 4.6) is plotted alongside the other four."),

  H2("3.8 Comparison of the Five Algorithms"),
  Caption("Table 3.2: Comparison of the five algorithms"),
  DataTable([1500, 1572, 1572, 1572, 1572, 1572],
    ["Aspect", "CatBoost", "XGBoost", "LightGBM", "Extra Trees", "Random Forest"],
    [
      ["Ensemble type", "Boosting", "Boosting", "Boosting", "Randomized averaging", "Randomized averaging"],
      ["Tree structure", "Symmetric (oblivious)", "Level-wise", "Leaf-wise", "Fully grown random trees", "Fully grown bootstrap trees"],
      ["Categorical features", "Handled natively", "Needs encoding", "Limited native support", "Needs encoding", "Needs encoding"],
      ["Main strength", "Less overfitting, direct categorical handling", "Accuracy and regularization", "Speed and low memory", "Low variance, fast training", "Simplicity, interpretability"],
      ["Main risk", "Slower training", "Many parameters to tune", "Overfits with too many leaves", "Large model size", "Slightly lower accuracy here"],
      ["Result here", "96.43% accuracy, deployed model", "Highest recall", "Highest ROC-AUC", "Highest accuracy and F1", "Lowest accuracy, simplest baseline"],
    ]
  ),
];

// ============================================================
// CHAPTER 4 — Results and Discussion
// ============================================================
const hp = [
  ["Parameter", "CatBoost", "XGBoost", "LightGBM", "Extra Trees", "Random Forest"],
  ["n_estimators / iterations", "300", "500", "500", "500", "500"],
  ["max_depth / depth", "3", "6", "7", "None", "None"],
  ["learning_rate", "\u2248 0.03", "0.05", "0.05", "\u2014", "\u2014"],
  ["Other key settings", "l2_leaf_reg=3, border_count=254, loss=Logloss", "subsample=0.8, colsample_bytree=0.8", "num_leaves=31, min_child_samples=20", "min_samples_split=2, min_samples_leaf=1, max_features='sqrt'", "min_samples_split=2, min_samples_leaf=1, max_features='sqrt'"],
  ["random_state / random_seed", "42", "42", "42", "42", "42"],
];
const perf = [
  ["CatBoost", "96.43%", "0.9780", "0.9500", "0.9638", "0.9936"],
  ["XGBoost", "96.33%", "0.9696", "0.9567", "0.9631", "0.9937"],
  ["LightGBM", "96.17%", "0.9682", "0.9547", "0.9614", "0.9940"],
  ["Extra Trees", "96.63%", "0.9794", "0.9527", "0.9659", "0.9931"],
  ["Random Forest", "96.07%", "0.9675", "0.9533", "0.9604", "0.9928"],
];
const cm = [
  ["CatBoost", "1468", "32", "75", "1425"],
  ["XGBoost", "1455", "45", "65", "1435"],
  ["LightGBM", "1453", "47", "68", "1432"],
  ["Extra Trees", "1470", "30", "71", "1429"],
  ["Random Forest", "1452", "48", "70", "1430"],
];
const ch4 = [
  H1("Chapter 4 \u2014 Results and Discussion"),
  P("All models are evaluated on the same test set of 3,000 records (1,500 No Flood and 1,500 Flood). The metrics used are accuracy, precision, recall, F1-score and ROC-AUC, together with the confusion matrix."),
  H2("4.1 Experimental Setup and Evaluation Theory"),
  P("Each model was trained on the 12,000-record training set and every model was evaluated on the same held-out test set of 3,000 records, with random_state / random_seed fixed to 42 throughout, so the comparison is fair. The key hyperparameters of each model, extracted directly from the saved, trained model files, are listed in Table 4.0."),
  Caption("Table 4.0: Key hyperparameters of the models (real, extracted from the trained models)"),
  DataTable([1500, 1572, 1572, 1572, 1572, 1572], hp[0], hp.slice(1)),

  H3("4.1.1 Confusion Matrix"),
  P("The confusion matrix compares the actual class with the class predicted by the model. For a Flood / No Flood problem, with Flood as the positive class, it contains four counts:"),
  Bullet("True Positive (TP): a flood occurred and the model predicted Flood."),
  Bullet("True Negative (TN): no flood occurred and the model predicted No Flood."),
  Bullet("False Positive (FP): no flood occurred but the model predicted Flood (a false alarm)."),
  Bullet("False Negative (FN): a flood occurred but the model predicted No Flood (a missed flood)."),
  P("All the other metrics are calculated from these four numbers."),
  H3("4.1.2 Accuracy, Precision, Recall and F1-score"),
  Bullet("Accuracy = (TP + TN) / (TP + TN + FP + FN). It is the fraction of all predictions that are correct. For CatBoost: (1425 + 1468) / 3000 = 0.9643, i.e. 96.43%."),
  Bullet("Precision = TP / (TP + FP). Of all the regions predicted as Flood, it shows how many really flooded. For CatBoost: 1425 / (1425 + 32) = 0.9780. High precision means few false alarms."),
  Bullet("Recall (sensitivity) = TP / (TP + FN). Of all the regions that really flooded, it shows how many the model found. For CatBoost: 1425 / (1425 + 75) = 0.9500. High recall means few missed floods."),
  Bullet("F1-score = 2 \u00d7 (Precision \u00d7 Recall) / (Precision + Recall). It is the harmonic mean of precision and recall. For CatBoost: 2 \u00d7 (0.9780 \u00d7 0.9500) / (0.9780 + 0.9500) = 0.9638."),
  P("In flood warning, the two kinds of error do not cost the same. A false alarm causes an unnecessary evacuation or deployment of resources, while a missed flood can cost lives. Recall is therefore the more critical metric for a warning system, which is why lowering the decision threshold so that more flood cases are caught, at the cost of a few more false alarms, is listed as a possible refinement (Section 6.2)."),
  H3("4.1.3 ROC Curve and ROC-AUC"),
  P("The Receiver Operating Characteristic (ROC) curve plots the True Positive Rate (recall) against the False Positive Rate, FPR = FP / (FP + TN), as the decision threshold is varied from 0 to 1. A model that guesses randomly follows the diagonal line, and a perfect model passes through the top-left corner. The Area Under the Curve (AUC) summarizes the curve into one number between 0.5 (random) and 1.0 (perfect) \u2014 the probability that the model gives a higher flood probability to a randomly chosen Flood record than to a randomly chosen No Flood record. All five models obtain an AUC of about 0.993 to 0.994, which means that they separate the two classes almost perfectly regardless of the threshold."),
  H3("4.1.4 Why Both Threshold-Based and Threshold-Free Metrics Are Reported"),
  P("Accuracy, precision, recall and F1 depend on the threshold (0.5 here), while ROC-AUC does not. Reporting both shows that the models are good not only at one operating point but also in their overall ranking ability. The test set is balanced (1,500 Flood and 1,500 No Flood records), so accuracy is not misleading; on an imbalanced dataset, precision, recall and F1 would be more informative."),
  H3("4.1.5 Train-Test Split and Fair Comparison"),
  P("The dataset is divided 80:20 into 12,000 training records and 3,000 test records. The models learn only from the training set. The test set is kept unseen until the final evaluation, so the reported scores estimate how the model will behave on new regions. All five models use the same split, which ensures that differences in the results are due to the algorithms and not due to different data."),

  H2("4.2 CatBoost Results"),
  P("CatBoost correctly classified 1,468 of 1,500 No Flood and 1,425 of 1,500 Flood records, giving an accuracy of 96.43%, precision 0.9780, recall 0.9500, F1-score 0.9638 and ROC-AUC 0.9936. It made 32 false positives and 75 false negatives."),
  Img(IMG("catboost_confusion_matrix.png"), 380, 300),
  Caption("Figure 4.1: Confusion matrix of CatBoost"),

  H2("4.3 XGBoost Results"),
  P("XGBoost reached an accuracy of 96.33%, precision 0.9696, recall 0.9567, F1-score 0.9631 and ROC-AUC 0.9937, with 45 false positives and 65 false negatives \u2014 the highest recall among the five models, meaning it missed the fewest real floods."),
  Img(IMG("xgboost_confusion_matrix.png"), 380, 300),
  Caption("Figure 4.2: Confusion matrix of XGBoost"),

  H2("4.4 LightGBM Results"),
  P("LightGBM reached an accuracy of 96.17%, precision 0.9682, recall 0.9547, F1-score 0.9614 and the highest ROC-AUC among the five models, 0.9940, with 47 false positives and 68 false negatives, while training fastest because of its leaf-wise, histogram-based growth strategy."),
  Img(IMG("lightgbm_confusion_matrix.png"), 380, 300),
  Caption("Figure 4.3: Confusion matrix of LightGBM"),

  H2("4.5 Extra Trees Results"),
  P("Extra Trees reached an accuracy of 96.63%, precision 0.9794, recall 0.9527, F1-score 0.9659 and ROC-AUC 0.9931, with the fewest false positives (30) and 71 false negatives \u2014 the highest accuracy and F1-score of the five models."),
  Img(IMG("extra_trees_confusion_matrix.png"), 380, 300),
  Caption("Figure 4.4: Confusion matrix of Extra Trees"),

  H2("4.6 Random Forest Results"),
  P("Random Forest reaches an accuracy of 96.07% with precision 0.9675, recall 0.9533, F1-score 0.9604 and ROC-AUC 0.9928. This is the lowest accuracy and the most false positives (48) of the five models, consistent with Random Forest being the structurally simplest ensemble, though the gap to the best model (Extra Trees, 96.63%) is only about half a percentage point."),
  Img(IMG("random_forest_confusion_matrix.png"), 380, 300),
  Caption("Figure 4.5: Confusion matrix of Random Forest"),

  H2("4.7 Comparison of Results"),
  Caption("Table 4.1: Test-set performance of all five models"),
  DataTable([1700, 1532, 1532, 1532, 1532, 1532], ["Model", "Accuracy", "Precision", "Recall", "F1-score", "ROC-AUC"], perf),
  Caption("Table 4.2: Confusion matrix counts"),
  DataTable([2200, 1700, 1700, 1700, 1700], ["Model", "TN", "FP", "FN", "TP"], cm),
  Img(IMG("ROC_AUC_Comparison.png"), 420, 300),
  Caption("Figure 4.6: ROC curve comparison (all five models)"),
  P("All five models cluster tightly between 96.07% and 96.63% accuracy and between 0.9928 and 0.9940 ROC-AUC, so the differences are small (less than 0.6 percentage points on 3,000 test records). Extra Trees has the highest accuracy, precision and F1-score, XGBoost has the highest recall, LightGBM has the highest ROC-AUC, and Random Forest is the simplest baseline with the lowest accuracy. CatBoost gives a balanced result with high accuracy and precision, and it handles categorical features such as Soil Type and Land Cover directly, so it was selected for the dashboard; because Extra Trees is marginally ahead on this test set, the choice is a practical one rather than a large difference in performance. For every model the number of false negatives (flood missed) is higher than false positives, which matters in flood warning because a missed flood is more costly than a false alarm."),

  H2("4.8 Flood Risk Dashboard"),
  P("The CatBoost model is deployed through an API and a web dashboard. The user enters the 15 features in the Risk Assessment form, or they are supplied automatically from live simulated sensor telemetry, and the dashboard returns the predicted class, the model confidence and a Flood / No Flood probability chart."),
  Caption("Figure 4.7: Risk assessment input form"),
  P("For heavy rainfall (100 mm), a river level of 3.2 m, a river discharge of 1,200 m\u00b3/s, 50% soil moisture, 55% drainage capacity and 45% urbanization, the dashboard predicts Flood Likely with 80.05% confidence."),
  Caption("Figure 4.8: Prediction result: flood likely"),
  P("For low rainfall (5 mm), a river level of 0.5 m, 95% drainage capacity and forest land cover, the dashboard predicts No Flood Expected with 99.98% confidence."),
  Caption("Figure 4.9: Prediction result: no flood expected"),
];

// ============================================================
// CHAPTER 5 — Resource Allocation
// ============================================================
const ch5 = [
  H1("Chapter 5 \u2014 Resource Allocation and Simulation"),
  H2("5.1 Data"),
  P("The resource allocation module converts the flood risk of each region into a practical emergency response plan. It uses simulated sensor readings together with predefined zone, depot and road network data. All data in this module is simulated or predefined for academic demonstration, and no live government data feed is connected."),
  Lead("Zone data.", "Kerala is divided into eight project-defined zones: Z1 North Kerala (Kasaragod), Z2 Kannur Region, Z3 Wayanad, Z4 Malappuram, Z5 Kozhikode, Z6 Thrissur, Z7 Ernakulam and Z8 South Kerala (Kottayam, Alappuzha, Kollam and Thiruvananthapuram). Each zone has geographical coordinates, population, elevation and a flood-stage level \u2014 the water level at which flooding begins, ranging from 2.5 m (Ernakulam) to 4.0 m (Thrissur)."),
  Lead("Depot data.", "Four resource depots supply the zones: D1 Kochi, D2 Kozhikode, D3 Thrissur and D4 Trivandrum. Each depot holds an inventory of rescue boats, medical teams, relief kits and water pumps. The total system inventory is 105 rescue boats, 95 medical teams, 9,500 relief kits and 60 water pumps."),
  Lead("Simulated sensor data.", "For each zone the system generates rainfall (mm and mm/hr), water level (m) and rate of rise (m/hr) at 15-minute intervals from T+0 to T+60, across several selectable scenarios (for example Normal Storm or Cloudburst)."),
  Lead("Road network.", "Depots, zones and road junctions are stored as nodes of a weighted graph. The edge weights are travel times."),

  H2("5.2 Model"),
  P("The resource allocation module follows the nine-step workflow shown in Figure 5.1. It loads the zone and depot data, generates simulated sensor readings, calculates the composite flood risk, estimates resource demand, builds the road network, optimizes the allocation, dispatches resources and displays the results on a GIS dashboard."),
  Caption("Figure 5.1: Resource allocation workflow"),
  H3("5.2.1 Overview of the Optimization Problem"),
  P("After the flood risk is known, the emergency control room has to answer three questions: how many units of each resource does each zone need, from which depot should each unit be sent, and along which road should it travel. The module solves these with three algorithmic tools: Dijkstra\u2019s algorithm for the shortest routes, Mixed Integer Linear Programming (MILP) for the optimal allocation, and a Greedy algorithm as a fast fallback."),
  H3("5.2.2 Composite Flood Risk Score"),
  P("The risk of each zone is expressed by a score R between 0 and 1, a weighted combination of normalized indicators:"),
  P("R = w1 \u00b7 WL + w2 \u00b7 RF + w3 \u00b7 RR + w4 \u00b7 V", { italic: true, align: AlignmentType.CENTER }),
  P("Here WL is the water level relative to the flood stage of the zone, RF is the rainfall intensity, RR is the rate of rise of the water level, V is the vulnerability of the zone (derived from its population and elevation), and w1 to w4 are weights that sum to 1. Each indicator is scaled to the range 0 to 1 before the combination, so that no indicator dominates only because of its units."),
  P("The use of the flood stage is important: the same water level of 1.2 m is harmless in a zone with a flood stage of 4.0 m (Thrissur) but much more serious in a zone with a flood stage of 2.5 m (Ernakulam). The vulnerability term makes a densely populated, low-lying zone score higher than a sparsely populated highland zone under the same weather \u2014 this is why Wayanad, although it often receives the highest rainfall, can stay Low even while other zones become Medium: its water level relative to its own flood stage is the lowest. The score is then converted into a class: Low (0 to 0.3), Medium (0.3 to 0.6) and Critical (0.6 to 1.0)."),
  H3("5.2.3 Demand Estimation"),
  P("The demand D(z, r) for resource r in zone z is estimated as:"),
  P("D(z, r) = Population at risk(z) \u00d7 demand rate(r) \u00d7 severity factor(R)", { italic: true, align: AlignmentType.CENTER }),
  P("The demand rate is the number of units of the resource needed per person at risk (for example, boats per thousand people), and the severity factor increases with the risk class so that a Critical zone receives an additional adjustment. The result is rounded up to a whole number of units. The demand of all zones is then given to the optimizer."),
  H3("5.2.4 Dijkstra\u2019s Shortest Path Algorithm"),
  P("Purpose. Given the road network as a weighted graph, Dijkstra\u2019s algorithm finds the route with the smallest total travel time from a source node (a depot) to every other node (zones and junctions). Each depot, zone and road junction is a node; each road between two nodes is an edge whose weight is the travel time. The graph is built with the NetworkX library of Python. Dijkstra\u2019s algorithm works correctly only when all edge weights are non-negative, which is true for travel times."),
  NumItem("Set dist[source] = 0 and dist[v] = \u221e for every other node v. Put all nodes in a priority queue Q ordered by dist."),
  NumItem("While Q is not empty, remove the node u with the smallest dist[u] from Q."),
  NumItem("For each neighbour v of u, compute alt = dist[u] + weight(u, v)."),
  NumItem("If alt < dist[v], set dist[v] = alt and prev[v] = u."),
  NumItem("To get the route to a target, follow prev[] backwards from the target to the source."),
  P("With a binary-heap priority queue the time complexity is O((V + E) log V), where V is the number of nodes and E the number of edges; the road network in this project is small, so the shortest paths from all four depots to all eight zones are found almost instantly. The travel-time matrix T(d, z) obtained from Dijkstra (4 depots \u00d7 8 zones) is used in two places: it is a cost in the MILP objective, so that nearer depots are preferred, and it gives the ETA of every dispatch shown on the dashboard."),
  H3("5.2.5 Mixed Integer Linear Programming (MILP)"),
  P("A linear program chooses the values of decision variables to minimize or maximize a linear objective while satisfying linear constraints. It is called a mixed integer program when some variables must take whole-number values, which is necessary here because one cannot send 2.4 boats."),
  P("Let x(d, z, r) be the number of units of resource r sent from depot d to zone z, and u(z, r) the unmet demand of resource r in zone z. Let S(d, r) be the stock of resource r at depot d, D(z, r) the demand, T(d, z) the travel time and P(z) a priority weight that is higher for Critical zones. The model is:"),
  P("Minimize: \u03b1 \u00b7 \u03a3 P(z) \u00b7 u(z, r) + \u03b2 \u00b7 \u03a3 T(d, z) \u00b7 x(d, z, r)", { italic: true, align: AlignmentType.CENTER }),
  P("subject to:"),
  NumItem("For every zone z and resource r: the sum of x(d, z, r) over all depots d, plus u(z, r), equals D(z, r). Demand is either supplied or counted as unmet."),
  NumItem("For every depot d and resource r: the sum of x(d, z, r) over all zones z is at most S(d, r). A depot cannot send more than its stock."),
  NumItem("x(d, z, r) and u(z, r) are non-negative integers."),
  P("The first term of the objective penalizes unmet demand, and the penalty is larger for Critical zones, so these zones are served first. The second term penalizes long travel times, so that when several depots could supply a zone, the closer one is used. The constants \u03b1 and \u03b2 control the balance between the two goals; \u03b1 is chosen much larger than \u03b2 so that meeting demand is more important than saving travel time."),
  P("Solver. The problem is written with the PuLP library and solved with the CBC (Coin-or Branch and Cut) solver, which uses the branch-and-bound method: it first solves the problem while ignoring the integer requirement (the LP relaxation), and if some variables are fractional it splits the problem into sub-problems, solving each and discarding any branch whose best possible value is already worse than the best integer solution found, with cutting planes added to tighten the relaxation. The result is an optimal allocation for the stated objective. A greedy rule decides one zone at a time and cannot undo an earlier decision, whereas MILP considers all zones, depots and resources together, so it can, for example, keep stock at a depot for a distant Critical zone rather than use it up on a nearer Medium zone \u2014 this global view is the main advantage of the method."),
  H3("5.2.6 Greedy Algorithm (Fallback)"),
  P("A greedy algorithm makes the locally best choice at each step without reconsidering earlier choices. It is simple and very fast, and it is used when the MILP solver fails or cannot find a solution in time."),
  NumItem("Sort the zones in decreasing order of risk score (Critical first, then Medium, then Low)."),
  NumItem("For each zone in this order, and for each resource type, sort the depots in increasing order of travel time to the zone."),
  NumItem("From the nearest depot, allocate min(remaining demand, available stock). If demand is still unmet, move to the next nearest depot."),
  NumItem("Reduce the depot stock by the quantity allocated, record the allocation, and continue with the next zone."),
  P("Sorting zones takes O(Z log Z), and for each zone and resource the depots are sorted and scanned, giving a total of about O(Z \u00b7 R \u00b7 D log D); with 8 zones, 4 resources and 4 depots this is negligible. Because the zones are served strictly in order, the highest-risk zones may use up scarce stock from a depot that would have been better used elsewhere, so the result may be sub-optimal \u2014 it is therefore used only as a safety net."),
  Caption("Table 5.5: Comparison of MILP and Greedy allocation"),
  DataTable([2200, 3580, 3580],
    ["Aspect", "MILP (PuLP + CBC)", "Greedy"],
    [
      ["Decision scope", "All zones, depots and resources together", "One zone at a time"],
      ["Optimality", "Optimal for the stated objective", "Not guaranteed"],
      ["Speed", "Slower; grows with problem size", "Very fast"],
      ["Role in the system", "Primary method", "Fallback if the solver fails"],
    ]
  ),
  H3("5.2.7 Time and Space Considerations"),
  P("The prediction module needs only a few milliseconds for one record, because it passes the 15 feature values through a trained set of trees. The Dijkstra computation on a small road graph is very fast. The MILP model is also small \u2014 4 depots \u00d7 8 zones \u00d7 4 resources = 128 allocation variables plus 32 unmet-demand variables, which CBC can normally handle quickly. The complete pipeline can therefore be refreshed at every 15-minute time step of the simulation, which supports the real-time behaviour of the dashboard."),

  H2("5.3 Outcome of Resource Allocation"),
  P("The resource allocation system produces a structured plan for supplying emergency resources to flood-prone zones. After processing the input data and simulated sensor readings, the system identifies the risk level of each zone, estimates the resources needed and allocates them from the depots according to stock and travel time, shown on a GIS dashboard built with React, Vite and React-Leaflet."),
  H3("5.3.1 Flood Detection Using Simulated Sensor Data"),
  P("The Live Data module (Figure 5.2) shows four values for each zone: current water level, flood stage, rainfall in the last 24 hours and composite risk score. At the start of a run (T+0), water levels are near 0 m in all eight zones under light rainfall, and risk scores are typically between 0.02 and 0.15, so all eight zones are Low risk."),
  Caption("Table 5.1: Live sensor data at T+0"),
  DataTable([2800, 1620, 1620, 1620, 1700],
    ["Zone", "Flood stage (m)", "Water level (m)", "Rainfall (mm)", "Risk score"],
    [
      ["Z1 North Kerala (Kasaragod)", "3.0", "0", "95", "0.10"],
      ["Z2 Kannur Region", "3.5", "0", "160", "0.12"],
      ["Z3 Wayanad", "2.8", "0", "220", "0.02"],
      ["Z4 Malappuram", "3.2", "0", "95", "0.15"],
      ["Z5 Kozhikode", "3.4", "0", "95", "0.13"],
      ["Z6 Thrissur", "4.0", "0", "95", "0.13"],
      ["Z7 Ernakulam", "2.5", "0", "95", "0.13"],
      ["Z8 South Kerala", "3.8", "0", "95", "0.11"],
    ]
  ),
  Caption("Figure 5.2: Live sensor data page"),
  P("Risk classification. Low (0 to 0.3): relatively low flood risk, no immediate emergency attention needed. Medium (0.3 to 0.6): moderate flood risk, continuous monitoring needed. Critical (0.6 to 1.0): high flood risk, highest priority in demand estimation and allocation."),
  P("Detection at T+30. As a storm develops, rainfall rises from light to moderate, water levels rise and the risk scores update accordingly; typically most zones move from Low to Medium while a sheltered, high-elevation zone such as Wayanad can stay Low because its water level relative to its own flood stage remains lowest."),
  Caption("Table 5.2: Zone-wise flood risk at T+30"),
  DataTable([2800, 1620, 1620, 1620, 1700],
    ["Zone", "Risk score", "Water level (m)", "Population at risk", "Class"],
    [
      ["Z1 North Kerala (Kasaragod)", "0.41", "1.08", "90,078", "Medium"],
      ["Z2 Kannur Region", "0.45", "1.27", "1,82,224", "Medium"],
      ["Z3 Wayanad", "0.18", "0.69", "47,921", "Low"],
      ["Z4 Malappuram", "0.43", "1.10", "2,84,820", "Medium"],
      ["Z5 Kozhikode", "0.47", "1.26", "2,22,367", "Medium"],
      ["Z6 Thrissur", "0.49", "1.48", "2,36,899", "Medium"],
      ["Z7 Ernakulam", "0.43", "0.92", "2,16,966", "Medium"],
      ["Z8 South Kerala", "0.46", "1.40", "1,47,104", "Medium"],
    ]
  ),
  Caption("Figure 5.3: Flood risk zones page at T+30"),
  P("Thrissur has the highest risk score in this illustrative run because it has the highest water level and a large population at risk; Wayanad has the lowest score and remains Low \u2014 although it can receive the highest rainfall, its risk score depends on water level, rate of rise and zone vulnerability, not on rainfall alone."),
  H3("5.3.2 Zone-Wise Resource Demand Estimation"),
  P("After the risk levels are identified, the system estimates the resources required in each zone from the population at risk, the composite risk score, the severity category and the demand rate of each resource, across four categories: rescue boats (rescue and evacuation), medical teams (emergency care), relief kits (essential needs) and water pumps (removing accumulated floodwater). Zones with a higher risk score and a larger population receive a higher demand, and Critical zones receive an additional adjustment."),
  H3("5.3.3 Optimized Resource Allocation"),
  P("The MILP model assigns the available depot stock to the zones. For each assignment it outputs the source depot, destination zone, resource type, allocated quantity and any unfulfilled demand. Critical zones get a higher unmet-demand penalty, so they are served first, and shorter travel times are preferred."),
  Caption("Table 5.3: Outcome of resource allocation at T+30"),
  DataTable([2800, 2200, 2200, 2160],
    ["Resource", "Allocated", "Total available", "Allocation (%)"],
    [
      ["Rescue boats", "105", "105", "100"],
      ["Medical teams", "90", "95", "94.7"],
      ["Relief kits", "6,410", "9,500", "67.5"],
      ["Water pumps", "56", "60", "93.3"],
    ]
  ),
  Caption("Figure 5.4: Dashboard at T+0 (initial condition)"),
  Caption("Figure 5.5: Dashboard at T+30 (after the storm develops)"),
  P("All 105 rescue boats are allocated, and medical teams and water pumps are allocated above 90%. Relief kits have the lowest allocation (67.5%), leaving 3,090 kits in depot reserve. Because no zone reaches Critical in this illustrative run, the system allocates in proportion to the Medium-risk demand and keeps the remaining stock as a reserve for later time steps."),
  Caption("Figure 5.6: Resource allocation page"),
  H3("5.3.4 Route Calculation and Travel-Time Estimation"),
  P("The road network is modelled with NetworkX, and Dijkstra's shortest-path algorithm finds the route from a depot to a zone. For each route the system gives the starting depot, destination zone, selected route, estimated travel time and availability, used both by the MILP model and to calculate the ETA of each dispatch."),
  Caption("Table 5.4: Sample dispatch routes and ETA at T+30"),
  DataTable([2200, 2600, 2600, 1800],
    ["Route", "Source depot", "Destination zone", "ETA (hours)"],
    [
      ["D2 to Z2", "D2 Kozhikode", "Z2 Kannur Region", "1.4"],
      ["D3 to Z4", "D3 Thrissur", "Z4 Malappuram", "1.2"],
      ["D1 to Z6", "D1 Kochi", "Z6 Thrissur", "1.2"],
      ["D4 to Z8", "D4 Trivandrum", "Z8 South Kerala", "1.3"],
    ]
  ),
  H3("5.3.5 Resource Dispatch and Inventory Management"),
  P("After the allocation is generated, the ResourceManager module receives the allocation plan, identifies the source depot and destination zone, checks the available quantity of the resource at the depot, determines the quantity that can actually be dispatched, updates the remaining inventory, creates a dispatch record, and stores the ETA and dispatch status (for example En Route or Dispatched)."),
  H3("5.3.6 GIS-Based Visualization of Resource Allocation"),
  P("The dashboard shows the complete results on one screen: summary cards (total zones, people at risk, critical zones, active dispatches, active alerts, current weather); a zone list and satellite map with depots and dispatch routes with ETA; a risk legend (Low/Medium/Critical); a zone detail panel; a flood risk score chart; a resource dispatch progress panel; and a simulation timeline with scenario selection, play/pause and speed control, so the dashboard updates risk levels, allocations and alerts in real time."),
  H3("5.3.7 Overall Outcome"),
  P("The resource allocation system demonstrates the combined use of risk assessment, demand estimation, mathematical optimization and geographical routing for flood emergency response: flood risk is identified from sensor data; resource demand is estimated per zone; a MILP-based allocation plan is generated; routes and ETAs are found with Dijkstra's algorithm; depot inventory is updated according to quantities actually dispatched; dispatch records are maintained; and the results are presented on a real-time GIS dashboard."),
  P("Limitations (original prototype). The sensor data is simulated, no zone reaching Critical in a mild scenario, and the composite risk score used for allocation was, in the original prototype, computed purely from rule-based telemetry with no connection to the trained flood-prediction model described in Chapters 3 and 4 \u2014 a gap this project closes in Section 5.4."),

  H2("5.4 ML-Integrated Risk Scoring"),
  P("In the original resource-allocation prototype, the composite risk score R described in Section 5.2.2 was computed purely from rule-based telemetry: water-level ratio, rate-of-rise, rainfall intensity and a fixed zone vulnerability weight. That score had no connection to the CatBoost flood-prediction model described in Chapters 3 and 4, even though the project's goal was for the predicted risk to feed the resource allocation module directly."),
  P("This gap is closed in the final system. For every zone, at every simulation step, the risk-scoring engine now also builds the 15-feature input row the CatBoost model expects \u2014 combining each zone's static geography (slope, drainage capacity, urbanization, deforestation, historical floods, population density, soil type, land cover) with its live sensor telemetry (rainfall, river level, river discharge, humidity, temperature) \u2014 and calls the deployed model to obtain a live flood probability for that zone. This ML-predicted probability is then blended with the rule-based composite score R into one final risk score:"),
  P("final_risk = ML_BLEND_WEIGHT \u00d7 ml_risk + (1 \u2212 ML_BLEND_WEIGHT) \u00d7 R, with ML_BLEND_WEIGHT = 0.6", { italic: true, align: AlignmentType.CENTER }),
  P("so the model's prediction carries the larger share (60%) of the final score used for severity classification and resource allocation, while the rule-based score (40%) still contributes directly measured, physically grounded signals such as the live rate of water-level rise. If the ML model is ever unavailable, the engine falls back gracefully to the pure rule-based score so the dashboard keeps working. This final blended score, not a disconnected rule-based number, is what is thresholded into Low / Medium / Critical severity and passed on to the MILP solver of Section 5.2.5, and it is also exposed through two new API endpoints, GET /api/model-info and POST /api/predict, and shown live, per zone, in a dedicated \u201cML Model\u201d dashboard tab."),
  Caption("Figure 5.7: Live per-zone ML probability vs. rule-based score (ML-integrated risk scoring)"),
  P("This closes the gap between the abstract's claim that \u201cthe predicted risk is then passed to a resource allocation module\u201d and the original Chapter 5, where the risk score passed to the optimizer never actually used the trained model's output."),
];

// ============================================================
// CHAPTER 6 — Conclusion and Future Work
// ============================================================
const ch6 = [
  H1("Chapter 6 \u2014 Conclusion and Future Work"),
  H2("6.1 Conclusion"),
  P("This project developed the Flood Intelligence System, which classifies flood risk using five tree-based models \u2014 CatBoost, XGBoost, LightGBM, Extra Trees and Random Forest \u2014 deploys the CatBoost model in a web dashboard, and links its prediction with rescue resource allocation using Mixed Integer Linear Programming (with a Greedy fallback) and Dijkstra's algorithm. The system supports early warning and faster, better-coordinated emergency response."),
  P("The five models were compared on a balanced test set of 3,000 records. All reached an accuracy between 96.07% and 96.63% and a ROC-AUC of about 0.993 to 0.994. Extra Trees had the highest accuracy (96.63%) and F1-score (0.9659), CatBoost reached 96.43% accuracy with 0.9780 precision and was selected for deployment for its native categorical handling, XGBoost had the highest recall (0.9567), LightGBM the highest ROC-AUC (0.9940), and Random Forest \u2014 the simplest of the five ensembles \u2014 the lowest accuracy (96.07%), though still within half a percentage point of the best model. Missed floods (false negatives) were more frequent than false alarms for every model, so lowering the decision threshold remains a useful improvement for a warning system."),
  P("Beyond prediction, the live CatBoost flood probability is genuinely blended with the rule-based composite risk score (60% model, 40% rule-based) into a single final risk score, which drives both the severity classification shown on the dashboard and the MILP resource allocation module, with Dijkstra's algorithm computing routes and ETAs from depots to the affected zones. This closes the gap, present in the original system design, between predicting flood risk and connecting that prediction to the resource allocation module that acts on it."),
  H2("6.2 Future Work"),
  Bullet("Replace the simulated sensor data and synthetic training dataset with real-time IoT sensor feeds (rainfall, water level) and live government or IMD data for the target region."),
  Bullet("A live weather API integration (OpenWeatherMap, keyed by an environment variable) is already present as an optional overlay; making it a required input to the prediction pipeline is natural future work."),
  Bullet("Add deep learning models such as LSTM for time-series forecasting, to complement the tree-based classifiers with trend-aware prediction."),
  Bullet("Use satellite imagery and GIS maps for region-level flood mapping and direct validation against ground truth."),
  Bullet("Add explainable AI (SHAP) so the dashboard can show which input features are driving an individual prediction, not just the overall probability."),
  Bullet("Deploy the system as a web and mobile application with SMS alerts, and validate it on real regional Indian flood data."),
];

// ============================================================
// CHAPTER 7 — References (verbatim, as cited in the source report)
// ============================================================
const refs = [
  "Abdul Rahman Ahmad Dahlan, Hayati Mohd Dahan, Md Yazid Mohd Saman, \u201cMachine Learning based flood risk prediction,\u201d IEEE Conference, 2013.",
  "Vivek Kumar Singh, Neelam Modanwal, Swati Basak, \u201cFlood Monitoring using Machine Learning,\u201d IEEE Conference, 2011.",
  "Arya Patekhede, Sakshi Warule, Sakshi Rathod, Shruti Sultan, Varsha Pimprale, \u201cFlood risk prediction using supervised and unsupervised ML technique,\u201d IEEE Conference, 2025.",
  "Fatos Xhafa, Eleana Asimakopoulou, Nik Bessis, Leonard Barolli, Makoto Takizawa, \u201cReal time and smart flood prediction system using IoT and ML,\u201d IEEE Conference, 2011.",
  "Ajay N. Upadhyaya et al., \u201cAdvanced Flood Risk Prediction Leveraging Geospatial Satellite Insights,\u201d IGI Global, 2025.",
  "Nidhi Agarwal, Ishika Arora, Harsh Saini, Ujjwal Sharma, \u201cEmploying Machine Learning for Flood Prediction,\u201d EAI Transactions, 2023.",
  "Aritra Kumar Mondal, \u201cFlood Prediction Dataset,\u201d Kaggle Dataset, 2024.",
  "Warner, \u201cFlood Risk in India,\u201d Kaggle Dataset, 2024.",
  "Suraj Wate, \u201cS4E5 Flood Prediction Dataset,\u201d GitHub Repository, 2024.",
  "Deepak Singh, \u201cEDA - Flood Prediction Dataset,\u201d Kaggle Notebook, 2024.",
  "xyznihal, \u201cXGBoost Regressor with a Flood Prediction Dataset,\u201d Kaggle Notebook, 2024.",
  "M. Saber, T. Boulmaiz, M. Guermoui, K. I. Abdrabo, S. A. Kantoush, T. Sumi, H. Boutaghane, T. Hori et al., \u201cEnhancing flood risk assessment through integration of ensemble learning approaches and physical-based hydrological modeling,\u201d Geomatics, Natural Hazards and Risk, vol. 14, no. 1, 2203798, 2023, doi: 10.1080/19475705.2023.2203798.",
  "R. S. Ajin, R. Costache, A. B\u0103rbulescu, R. Fanti, and S. Segoni, \u201cFlood Susceptibility Assessment Using Multi-Tier Feature Selection and Ensemble Boosting Machine Learning Models,\u201d Water, vol. 17, no. 14, 2041, 2025, doi: 10.3390/w17142041.",
  "M. Shirmohammadi, S. Pirasteh, W. Li, and D. Mafi-Gholami, \u201cFlood risk mapping and performance efficiency evaluation of machine learning algorithms: Best practice in northern Iran,\u201d ISPRS Archives, vol. XLVIII-G-2025, pp. 1347\u20131354, 2025.",
  "S. P. Kadiyala and W. L. Woo, \u201cFlood Prediction and Analysis on the Relevance of Features using Explainable Artificial Intelligence,\u201d arXiv:2201.05046, 2022.",
  "V. Hanumantha Rao et al., \u201cFlood Prediction Using Machine Learning,\u201d Int. J. Scientific Research in Computer Science, Engineering and Information Technology, 2022, doi: 10.32628/IJSRCSEIT.",
  "\u201cStream-Flow Forecasting of Small Rivers Based on LSTM,\u201d arXiv:2001.05681, 2020.",
  "S. Pokharel and T. Roy, \u201cA Parsimonious Setup for Streamflow Forecasting using CNN-LSTM,\u201d arXiv:2404.07924, 2024.",
  "\u201cRiverine Flood Prediction and Early Warning in Mountainous Regions using Artificial Intelligence,\u201d arXiv:2505.18645, 2025.",
  "M. L. Taccari, K. Tazi et al., \u201cAIFL: A Global Daily Streamflow Forecasting Model Using a Deterministic LSTM Pre-trained on ERA5-Land and Fine-tuned on IFS,\u201d arXiv:2602.16579, 2026.",
  "F. Wang, W. Wang, W. Bi, W. Lin, and D. Zhang, \u201cDual-Stage Attention-Based LSTM Network for Multiple Time Steps Flood Forecasting,\u201d Proc. IAHS, vol. 386, pp. 141\u2013, 2024.",
  "\u201cWater Preservation in Soan River Basin using Deep Learning Techniques,\u201d arXiv:1906.10852, 2019.",
  "\u201cTowards Operational Streamflow Forecasting in the Limpopo River Basin using Long Short-Term Memory Networks,\u201d arXiv:2601.06941, 2026.",
  "\u201cFine Flood Forecasts: Incorporating local data into global models through fine-tuning,\u201d arXiv:2504.12559, 2025.",
  "K. L. Lewkebandara, \u201cExploring the Applicability and Reliability of Machine Learning Tools in Streamflow Forecasting,\u201d M.Sc. thesis, University of Manitoba.",
];
const ch7 = [
  H1("Chapter 7 \u2014 References"),
  ...refs.map((r, i) => P(`[${i + 1}] ${r}`, { align: AlignmentType.LEFT })),
];

// ============================================================
// ASSEMBLE DOCUMENT
// ============================================================
const allBody = [...front, ...lof, ...lot, ...ch1, ...ch2, ...ch3, ...ch4, ...ch5, ...ch6, ...ch7];

const doc = new Document({
  numbering: {
    config: [
      { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
      { reference: "numbered", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
    ],
  },
  styles: {
    default: {
      document: { run: { font: "Times New Roman", size: 24 } },
      heading1: { run: { font: "Times New Roman", size: 32, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 240, after: 200 }, keepNext: true } },
      heading2: { run: { font: "Times New Roman", size: 28, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 280, after: 160 }, keepNext: true } },
      heading3: { run: { font: "Times New Roman", size: 24, bold: true, color: "2E5090" }, paragraph: { spacing: { before: 200, after: 120 }, keepNext: true } },
    },
  },
  sections: [
    {
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      footers: {
        default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
          children: [new TextRun({ children: [PageNumber.CURRENT], font: "Times New Roman", size: 20 })] })] }),
      },
      children: allBody,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(__dirname + "/Flood_Intelligence_System_Report.docx", buf);
  console.log("DONE: Flood_Intelligence_System_Report.docx written, " + buf.length + " bytes");
}).catch((e) => { console.error("BUILD FAILED:", e); process.exit(1); });
