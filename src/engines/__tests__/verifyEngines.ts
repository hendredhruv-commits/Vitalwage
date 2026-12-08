import assert from 'node:assert/strict';
import { calculateSalaryProtection } from '../salaryProtectionEngine';
import { calculatePayrollComparison } from '../payrollComparisonEngine';
import { simulateProductionScenarios } from '../productionEngine';
import { evaluatePayrollRiskHorizons } from '../payrollRiskEngine';
import { createScenarioPresets, runSixMonthForecast } from '../forecastEngine';
import { parseConsultantInstruction } from '../consultantParser';
import { createShreeIndustriesSeed } from '../../data/shreeIndustriesSeed';

function runTests() {
  console.log('Running VITALWAGE deterministic financial engine test suite...\n');

  // 1. Salary Protection — Prompt Exact Baseline (₹7L payroll, ₹5L cash, ₹1L essentials -> ₹4L avail, ₹3L gap, RED)
  const spBaseline = calculateSalaryProtection({
    totalMonthlyPayroll: 700000,
    availableCash: 500000,
    segregatedPayrollReserve: 0,
    plannedPayrollReserve: 150000, // target only — MUST NOT count as liquid cash
    essentialOperationalExpenses: 65000,
    otherCommittedObligations: 35000,
    collectedReceivables: 210000,
    expectedReceivables: 100000,
    overdueReceivables: 140000,
    uncertainReceivables: 60000,
    upcomingSalaryDate: '2027-01-05',
  });
  assert.equal(spBaseline.availableFundsForPayroll, 400000);
  assert.equal(spBaseline.salaryFundingGap, 300000);
  assert.equal(spBaseline.riskLevel, 'RED');
  assert.equal(spBaseline.payrollCoveragePct, 57.1);
  console.log('PASS [Module 1]: Baseline ₹7L payroll / ₹5L cash / ₹1L essentials => ₹3L gap (RED, 57.1%)');

  // 2. Salary Protection — Sufficient cash (GREEN)
  const spGreen = calculateSalaryProtection({
    totalMonthlyPayroll: 700000,
    availableCash: 950000,
    segregatedPayrollReserve: 100000,
    plannedPayrollReserve: 0,
    essentialOperationalExpenses: 100000,
    otherCommittedObligations: 50000,
    collectedReceivables: 0,
    expectedReceivables: 0,
    overdueReceivables: 0,
    uncertainReceivables: 0,
    upcomingSalaryDate: '2027-01-05',
  });
  assert.equal(spGreen.availableFundsForPayroll, 900000);
  assert.equal(spGreen.salaryFundingGap, 0);
  assert.equal(spGreen.riskLevel, 'GREEN');
  console.log('PASS [Module 1]: Sufficient cash => GREEN with ₹2,00,000 surplus');

  // 3. Salary Protection — Essential expenses exceed available cash
  const spNegative = calculateSalaryProtection({
    totalMonthlyPayroll: 700000,
    availableCash: 80000,
    segregatedPayrollReserve: 0,
    plannedPayrollReserve: 0,
    essentialOperationalExpenses: 150000,
    otherCommittedObligations: 50000,
    collectedReceivables: 0,
    expectedReceivables: 0,
    overdueReceivables: 0,
    uncertainReceivables: 300000,
    upcomingSalaryDate: '2027-01-05',
  });
  assert.equal(spNegative.availableFundsForPayroll, -120000);
  assert.equal(spNegative.effectiveAllocatedPayrollFunds, 0);
  assert.equal(spNegative.salaryFundingGap, 700000);
  assert.equal(spNegative.riskLevel, 'RED');
  console.log('PASS [Module 1]: Essential expenses > cash clamped cleanly to 0 allocated, full ₹7L gap');

  // 4. Payroll MoM Comparison — ₹7,00,000 -> ₹6,30,000 (-10% due to separations, not individual cuts)
  const seed = createShreeIndustriesSeed();
  const prevCycle = { ...seed.payrollCycles[0], totalLiability: 700000 };
  const currCycle = {
    ...seed.payrollCycles[1],
    totalLiability: 630000,
    separationsCount: 10,
    separationsPayrollImpact: -70000,
    individualReductionsCount: 0,
    individualReductionsImpact: 0,
  };
  const mom = calculatePayrollComparison(prevCycle, currCycle);
  assert.equal(mom.differenceInr, -70000);
  assert.equal(mom.percentageChange, -10);
  assert.equal(mom.direction, 'decrease');
  assert.ok(mom.interpretationNotice.includes('not individual employee wage reductions'));
  console.log('PASS [Payroll MoM]: ₹7,00,000 -> ₹6,30,000 (-10%) properly separated from wage cuts');

  // 5. Production-Aware Salary Protection (4 scenarios)
  const prodScenarios = simulateProductionScenarios({
    capacityUnits: 10000,
    confirmedDemandUnits: 6000,
    currentProductionUnits: 7200,
    finishedGoodsInventoryUnits: 3000,
    usableFinishedGoodsUnits: 2200,
    rawMaterialInventoryValue: 151800,
    rawMaterialCostPerUnit: 62,
    productionOverheadPerUnit: 28,
    sellingPricePerUnit: 240,
    plannedRawMaterialPurchases: 400000,
    supplierCommitmentMinimum: 140000,
    monthlyPayroll: 700000,
    availableCash: 500000,
    essentialNonProductionCommitments: 100000,
  });
  assert.equal(prodScenarios.length, 4);
  const currentPlan = prodScenarios[0];
  const invPlan = prodScenarios[2];
  assert.equal(invPlan.inventoryUtilizedUnits, 2200);
  assert.equal(invPlan.plannedProductionUnits, 3800);
  assert.ok(invPlan.projectedCashLeftForPayroll > currentPlan.projectedCashLeftForPayroll);
  console.log('PASS [Module 3]: 4 Production scenarios respect usable stock (2,200/3,000) & supplier floor');

  // 6. Automatic Payroll Risk Detection (30 / 15 / 7 days)
  const horizons = evaluatePayrollRiskHorizons({
    companyId: seed.company.companyId,
    payrollCycle: seed.payrollCycles[1],
    financialRecord: seed.financialRecord,
    receivables: seed.receivables,
    previousDelayCount: 1,
  });
  assert.equal(horizons.length, 3);
  assert.equal(horizons[2].horizonDays, 7);
  assert.equal(horizons[2].riskLevel, 'RED');
  console.log('PASS [Module 5]: 30/15/7-day pre-payday risk horizons detect 7-day RED shortage');

  // 7. Six-Month Forecasting & Workforce Math (exact prompt examples!)
  const presets = createScenarioPresets(seed.company.companyId, 100, 700000);
  const baseInput = {
    companyId: seed.company.companyId,
    financialRecord: seed.financialRecord,
    initialReceivablesTotal: 300000,
    currentEmployees: 100,
    currentMonthlyPayroll: 700000,
  };

  // +10 hires effective Month 3 -> M1 & M2 remain 100 (₹7L), M3+ becomes 110 (₹7,70,000)
  const hireResult = runSixMonthForecast(baseInput, {
    ...presets[0],
    newHiresCount: 10,
    workforceChangeEffectiveMonth: 3,
    salaryIncrementPct: 0,
  });
  assert.equal(hireResult.months[0].workforceStrength, 100);
  assert.equal(hireResult.months[1].totalMonthlyPayroll, 700000);
  assert.equal(hireResult.months[2].workforceStrength, 110);
  assert.equal(hireResult.months[2].totalMonthlyPayroll, 770000);
  assert.ok(hireResult.months[2].oneTimeWorkforceCosts > 0);
  assert.equal(hireResult.months[3].oneTimeWorkforceCosts, 0);

  // +10 hires AND +10% increment -> 110 * ₹7,700 = ₹8,47,000
  const combinedResult = runSixMonthForecast(baseInput, {
    ...presets[0],
    newHiresCount: 10,
    workforceChangeEffectiveMonth: 2,
    salaryIncrementPct: 10,
    salaryChangeEffectiveMonth: 2,
  });
  assert.equal(combinedResult.months[1].totalMonthlyPayroll, 847000);

  // -10 workforce reduction -> 90 employees, ₹6,30,000 monthly payroll + separate separation cost
  const reductionResult = runSixMonthForecast(baseInput, {
    ...presets[0],
    workforceReductionCount: 10,
    workforceChangeEffectiveMonth: 2,
    separationNoticeCostPerEmployee: 14000,
  });
  assert.equal(reductionResult.months[1].workforceStrength, 90);
  assert.equal(reductionResult.months[1].totalMonthlyPayroll, 630000);
  assert.equal(reductionResult.months[1].oneTimeWorkforceCosts, 140000);

  // Optimistic vs Pessimistic ordering
  const optRes = runSixMonthForecast(baseInput, presets[1]);
  const pessRes = runSixMonthForecast(baseInput, presets[2]);
  assert.ok(optRes.endingCashBalance > pessRes.endingCashBalance);
  assert.equal(pessRes.overallRisk, 'RED');
  console.log(
    'PASS [Module 6]: 6-month forecast & workforce simulator verified (₹7.7L hire, ₹8.47L combined, ₹6.3L reduction, non-retroactive effective months)'
  );

  // 8. CEO AI Consultant Instruction Parser & Exact Revenue Level Shift Math
  const hireCmd = parseConsultantInstruction('Can we afford to hire 10 more employees from month 3?', 100);
  assert.equal(hireCmd.isResetCommand, false);
  assert.equal(hireCmd.patch.newHiresCount, 10);
  assert.equal(hireCmd.patch.workforceChangeEffectiveMonth, 3);

  const salCmd = parseConsultantInstruction('What happens if we increase salaries by 10% in month 2?', 100);
  assert.equal(salCmd.patch.salaryIncrementPct, 10);
  assert.equal(salCmd.patch.salaryChangeEffectiveMonth, 2);

  const revDropCmd = parseConsultantInstruction('What if revenue declines by 15% and raw material costs rise by 5%?', 100);
  assert.equal(revDropCmd.patch.revenueLevelShiftPct, -15);
  assert.equal(revDropCmd.patch.monthlyRevenueGrowthPct, 0);
  assert.equal(revDropCmd.patch.rawMaterialCostChangePct, 5);
  const revDropForecast = runSixMonthForecast(baseInput, {
    ...presets[0],
    ...revDropCmd.patch,
  });
  assert.equal(
    revDropForecast.months[0].projectedRevenue,
    Math.round(seed.financialRecord.monthlyRevenue * 0.85)
  );
  assert.equal(
    revDropForecast.months[5].projectedRevenue,
    Math.round(seed.financialRecord.monthlyRevenue * 0.85)
  );

  const orderCmd = parseConsultantInstruction('Win new order of ₹2.5 lakh from month 2 and improve collection efficiency to 95%', 100);
  assert.equal(orderCmd.patch.newOrderMonthlyRevenueInr, 250000);
  assert.equal(orderCmd.patch.newOrderEffectiveMonth, 2);
  assert.equal(orderCmd.patch.collectionEfficiencyPct, 95);

  const resetCmd = parseConsultantInstruction('reset all and show current graph', 100);
  assert.equal(resetCmd.isResetCommand, true);
  console.log(
    'PASS [AI Consultant Parser]: Natural-language instructions (hiring, salary hike, exact -15% revenue level shift, ₹2.5L order, reset) verified accurately'
  );

  console.log('\nAll VITALWAGE deterministic tests passed successfully.');
}

runTests();
