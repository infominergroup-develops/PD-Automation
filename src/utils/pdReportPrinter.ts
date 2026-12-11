import type { ParsedCreditReport } from '../types/creditTypes';
import { PHOTO_CATEGORIES, PHOTO_SECTIONS } from '../components/pd/fieldInvestigation/photoEvidence';
import type { IndusIndDetails } from '../components/pd/indusind/useIndusIndDetails';
// Dedicated Company Standard PD Report Printer Module
// Adheres strictly to Infominer Services Private Limited (Chartered Accountant) format

import { coverLogoBase64 as coverLogo } from '../images/logoBase64';
import { maheshLogoBase64 } from '../images/maheshLogoBase64';


/** True when a report field holds real content rather than being empty or the "Not provided" placeholder. */
export const isProvided = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && value !== 'Not provided';

/** Additional addresses with their report labels; blank entries are left out, so none means no rows. */
export function additionalAddressRows(data: PDReportPrintData): { label: string; address: string }[] {
  const addresses = (data.additionalAddresses || []).map((a) => a.trim()).filter(Boolean);
  return addresses.map((address, i) => ({
    label: addresses.length > 1 ? `Additional Address ${i + 1}` : 'Additional Address',
    address,
  }));
}

export interface ReportPhotoSection {
  title: string;
  photos: NonNullable<PDReportPrintData['photos']>;
}

/**
 * The report's photos grouped by upload section, in order, leaving out sections with no photos.
 * Photos without a known section (e.g. saved before sections existed) come last under "Other Photos".
 * `titles` renames sections for a lender, e.g. "Office Visit Photos" for salaried applicants.
 */
export function reportPhotoSections(
  photos: PDReportPrintData['photos'] = [],
  titles: Partial<Record<string, string>> = {},
): ReportPhotoSection[] {
  const known = new Set(PHOTO_CATEGORIES);
  const sections: ReportPhotoSection[] = PHOTO_SECTIONS.map(({ category, title }) => ({
    title: titles[category] ?? title,
    photos: photos.filter((photo) => photo.category === category),
  }));
  sections.push({ title: 'Other Photos', photos: photos.filter((photo) => !known.has(photo.category)) });
  return sections.filter((section) => section.photos.length > 0);
}

const PHOTO_HEAD_STYLE = 'border:1px solid #000; padding:6px; text-align:center; font-weight:bold; font-size:10pt; background-color:#f3f4f6;';

/** "Photographs" annexure with one titled block per section that has photos; '' when there are none. */
export function photoSectionsHTML(data: PDReportPrintData): string {
  const sections = reportPhotoSections(data.photos);
  if (sections.length === 0) return '';
  return `
  <div style="page-break-before: always; margin-top: 15px;"></div>
  <table style="width:100%; border-collapse:collapse; margin-bottom:20px;">
    <tr><td style="${PHOTO_HEAD_STYLE} font-size:11pt;">Photographs</td></tr>
    ${sections.map((section) => `
    <tr><td style="${PHOTO_HEAD_STYLE}">${section.title}</td></tr>
    <tr><td style="border:1px solid #000; padding:8px;">
      <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:10px;">
        ${section.photos.map((photo) => `
        <div style="border:1px solid #000; padding:5px; text-align:center; break-inside:avoid;">
          <img src="${photo.dataUrl}" alt="${photo.name || section.title}" style="max-width:100%; max-height:250px; display:block; margin:0 auto; object-fit:contain;" />
          <div style="font-size:8pt; margin-top:5px; font-weight:bold;">${photo.name || section.title}</div>
        </div>`).join('')}
      </div>
    </td></tr>`).join('')}
  </table>`;
}

/** Fixed "Current Obligation" sentence; the PD officer only types the loan count and the total monthly EMI. */
export function describeCurrentObligation(count: number, monthlyEmi: number): string {
  if (count <= 0 && monthlyEmi <= 0) return 'The applicant currently has no running obligations.';
  return `The applicant currently has ${count} running obligations, the amount of which is Rs. ${monthlyEmi}/- per month. ( As per CRIF Report )`;
}

/** The "Less: Existing EMI" note when the obligations were entered on the form, otherwise undefined. */
export function enteredObligationNote(data: PDReportPrintData): string | undefined {
  if (data.currentObligationCount === undefined && data.currentObligationEmi === undefined) return undefined;
  return describeCurrentObligation(Number(data.currentObligationCount) || 0, Number(data.currentObligationEmi) || 0);
}

/** Customer / supplier form rows → report rows. The form stores the remark as `feedback`; templates read `remark`. */
export const toReportContacts = (rows: Array<{ name?: string; phone?: string; feedback?: string; remark?: string }>) =>
  rows
    .filter(row => row.name?.trim())
    .map(row => ({ name: row.name!, phone: row.phone || '', remark: row.feedback || row.remark || '' }));

/**
 * "Number of staffs" row. The form sends its summary sentence (e.g. "2 external staff/labour engaged. ...");
 * older records may hold a bare number.
 */
export function describeStaffCount(staffCount: string | number | undefined): string {
  const raw = String(staffCount ?? '').trim();
  if (!isProvided(raw) || raw === '0') return 'He is self-employed and operates the business by himself.';
  return /^\d+$/.test(raw) ? `The business employs ${raw} staff members.` : raw;
}

export function getUniversalCoverPageCSS(): string {
  return `
    .exec-page { position: relative; background: #ffffff; padding: 25px 35px 80px 35px; page-break-after: always; min-height: 100vh; display: flex; flex-direction: column; justify-content: flex-start; box-sizing: border-box; overflow: visible; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); margin-bottom: 20px; }
    .exec-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; position: relative; z-index: 2; }
    .exec-logo-container { display: flex; align-items: center; gap: 12px; }
    .exec-header-links { font-size: 9pt; color: #64748b; letter-spacing: 1px; }
    .exec-title-area { margin-bottom: 20px; position: relative; z-index: 2; }
    .exec-subtitle { font-size: 10pt; color: #64748b; text-transform: uppercase; letter-spacing: 3px; margin-bottom: 10px; }
    .exec-title { font-size: 32pt; font-weight: 800; color: #1e3a8a; line-height: 1.1; margin-bottom: 15px; }
    .exec-client { font-size: 12pt; color: #1e3a8a; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; }
    .exec-section { margin-bottom: 15px; position: relative; z-index: 2; }
    .exec-section-header { display: flex; align-items: center; background: #f1f5f9; border-radius: 6px; padding: 0; margin-bottom: 15px; overflow: hidden; }
    .exec-section-number { background: #1e3a8a; color: #ffffff; font-size: 14pt; font-weight: 700; padding: 10px 20px; }
    .exec-section-title { font-size: 11pt; font-weight: 700; color: #334155; padding-left: 20px; letter-spacing: 1px; text-transform: uppercase; }
    .exec-table { width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #ffffff; }
    .exec-table td { padding: 15px; border-bottom: 1px solid #e2e8f0; font-size: 10pt; vertical-align: middle; }
    .exec-table tr:last-child td { border-bottom: none; }
    .exec-table .td-icon { width: 40px; text-align: center; color: #1e3a8a; border-right: 1px solid #e2e8f0; }
    .exec-table .td-label { width: 40%; color: #475569; font-weight: 600; border-right: 1px solid #e2e8f0; }
    .exec-table .td-value { color: #1e293b; font-weight: 500; }
    .exec-pill-green { background: #166534; color: #ffffff; padding: 6px 16px; border-radius: 20px; font-size: 9pt; font-weight: 600; display: inline-block; }
    .exec-pill-red { background: #991b1b; color: #ffffff; padding: 6px 16px; border-radius: 20px; font-size: 9pt; font-weight: 600; display: inline-block; }
    .exec-pill-amber { background: #d97706; color: #ffffff; padding: 6px 16px; border-radius: 20px; font-size: 9pt; font-weight: 600; display: inline-block; }
    .exec-overview-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; background: #ffffff; page-break-inside: auto; break-inside: auto; }
    .exec-overview-icon { float: left; width: 60px; text-align: center; color: #1e3a8a; }
    .exec-overview-text { margin-left: 80px; font-size: 10pt; color: #334155; line-height: 1.6; border-left: 2px solid #e2e8f0; padding-left: 20px; text-align: justify; display: block; }
    .exec-overview-box::after { content: ""; display: table; clear: both; }
    .exec-footer { position: absolute; bottom: 20px; left: 40px; right: 40px; display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 15px; font-size: 9pt; color: #1e293b; font-weight: 600; z-index: 2; }
    .shape-1 { position: absolute; top: -50px; right: -50px; width: 300px; height: 300px; background: #fdf6e3; border-radius: 50%; z-index: 1; }
    .shape-3 { position: absolute; top: 150px; right: -20px; width: 100px; height: 300px; background: #e2e8f0; transform: rotate(45deg); z-index: 1; }
    .shape-4 { position: absolute; top: 100px; right: -80px; width: 100px; height: 300px; background: #fef08a; transform: rotate(45deg); z-index: 1; }
    .exec-icon svg { width: 24px; height: 24px; stroke: currentColor; stroke-width: 2; fill: none; stroke-linecap: round; stroke-linejoin: round; }
  `;
}

/** Logo, name and footer label of the company issuing the report (chosen on the company selection screen). */
export function reportBranding(data: PDReportPrintData): { logo: string; name: string | null; footerLabel: string } {
  if (data.companyHeader?.id === 'mahesh') {
    return { logo: maheshLogoBase64, name: data.companyHeader.name, footerLabel: data.companyHeader.name };
  }
  return { logo: coverLogo, name: null, footerLabel: 'Infominer' };
}

/** Logo block for the executive-summary page headers. */
export function execHeaderLogoHTML(data: PDReportPrintData): string {
  const { logo, name } = reportBranding(data);
  return `
      <div class="exec-logo-container">
        <img src="${logo}" style="max-height: ${name ? 56 : 40}px;" alt="${name || 'Infominer Services Pvt. Ltd.'}" />
        ${name ? `<div style="font-size: 14pt; font-weight: 800; color: #0b3d63; letter-spacing: 0.5px;">${name}</div>` : ''}
      </div>`;
}

// Formats a YYYY-MM-DD value (from the form's <input type="date">) as DD-MM-YYYY for reports.
// Already-formatted strings, defaults and empty values pass through unchanged, so it is safe on any date field.
export function formatReportDate(d?: string): string {
  if (!d) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : d;
}

export function getUniversalCoverPageHTML(data: PDReportPrintData, appNo: string, reportDate: string, caseStatus: string): string {
  const clientName = data.clientBankName || data.companyHeader?.name || 'INFOMINER SERVICES PVT. LTD.';
  return `
  <div class="exec-page">
    <div class="shape-1"></div>
    <div class="shape-3"></div>
    <div class="shape-4"></div>
    
    <div class="exec-header">
${execHeaderLogoHTML(data)}
      <div class="exec-header-links">Insights | Data | Better Decisions</div>
    </div>
    
    <div class="exec-title-area">
      <div class="exec-subtitle">EXECUTIVE SUMMARY</div>
      <div class="exec-title">Personal Discussion<br/>Credit Assessment Report</div>
      <div class="exec-client">${clientName}</div>
    </div>
    
    <div class="exec-section">
      <div class="exec-section-header">
        <div class="exec-section-number">01</div>
        <div class="exec-section-title">APPLICANT DETAILS</div>
      </div>
      <table class="exec-table">
        <tr>
          <td class="td-icon"><div class="exec-icon"><svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></div></td>
          <td class="td-label">Applicant Name</td>
          <td class="td-value">${data.applicantName || '-'}</td>
        </tr>
        <tr>
          <td class="td-icon"><div class="exec-icon"><svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg></div></td>
          <td class="td-label">Business / Firm</td>
          <td class="td-value">${data.firmName || 'Not provided'}</td>
        </tr>
        <tr>
          <td class="td-icon"><div class="exec-icon"><svg viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><circle cx="8.5" cy="11.5" r="2.5"></circle><path d="M20 18v-2a4 4 0 0 0-4-4h-5a4 4 0 0 0-4 4v2"></path></svg></div></td>
          <td class="td-label">Application ID</td>
          <td class="td-value">${appNo}</td>
        </tr>
        <tr>
          <td class="td-icon"><div class="exec-icon"><svg viewBox="0 0 24 24"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg></div></td>
          <td class="td-label">Loan Amount</td>
          <td class="td-value">₹${Number(data.appliedAmount || data.loanAmount || 0).toLocaleString('en-IN')}</td>
        </tr>
        <tr>
          <td class="td-icon"><div class="exec-icon"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg></div></td>
          <td class="td-label">Report Date</td>
          <td class="td-value">${reportDate}</td>
        </tr>
        <tr>
          <td class="td-icon"><div class="exec-icon"><svg viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"></polyline><polyline points="23 20 23 14 17 14"></polyline><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path></svg></div></td>
          <td class="td-label">Case Status</td>
          <td class="td-value"><div class="${String(caseStatus).toLowerCase().includes('not') ? 'exec-pill-red' : String(caseStatus).toLowerCase().includes('demerit') ? 'exec-pill-amber' : 'exec-pill-green'}">${caseStatus}</div></td>
        </tr>
      </table>
    </div>
    
    <div class="exec-section">
      <div class="exec-section-header">
        <div class="exec-section-number">02</div>
        <div class="exec-section-title">BUSINESS OVERVIEW</div>
      </div>
      <div class="exec-overview-box">
        <div class="exec-overview-icon">
          <div class="exec-icon"><svg viewBox="0 0 24 24" style="width: 36px; height: 36px;"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg></div>
        </div>
        <div class="exec-overview-text">
          ${data.briefBusinessProfile || 'The applicant is engaged in business activities as per the information shared during the personal discussion. The business appears to be operational and has been running as per the applicant’s statement.'}
        </div>
      </div>
    </div>
    
    <div class="exec-footer">
      <div>${reportBranding(data).footerLabel}</div>
      <div>Cover Page</div>
    </div>
  </div>
  `;
}

export interface PDReportPrintData {
  companyHeader?: {
    /** Company id from the selection screen, e.g. 'infominers' or 'mahesh'. */
    id?: string;
    name: string;
    cin: string;
    designation: string;
    address: string;
  };
  clientBankName?: string;
  caseInitiationDate?: string;
  reportDate?: string;
  visitDate?: string;
  applicationNumber?: string;
  statusOfCase?: string;
  documentsSeen?: string[];
  
  // Applicant & Co-applicant Profile
  partnersDirectorsDetails?: string;
  profitMargin?: number | string;
  applicantName: string;
  applicantPhone?: string;
  coApplicantName?: string;
  coApplicantRelation?: string;
  coApplicantPhone?: string;
  coApplicants?: any[];
  femaleCandidateDetails?: string;
  firmName?: string;
  loanAmount?: number | string;
  loanType?: string;
  loanPurpose?: string;
  endUseOfLoan?: string;
  residenceAddress?: string;
  tataCapitalDistance?: string;
  additionalAddresses?: string[];
  businessAddress?: string;
  meetingAddress?: string;
  metPersonName?: string;
  metPersonIdProof?: string;
  personMetQualification?: string;
  executiveName?: string;
  reportedBy?: string; // platform user who generated the report

  // Residence & Business Details
  locatingPremisesType?: string;
  residenceOwnership?: string;
  houseDetails?: string;
  residenceHouseDetails?: string;
  shopAreaSqFt?: number | string;
  yearsInBusiness?: number;
  constitution?: string;
  monthlyRent?: number | string;
  inventoryValue?: number | string;
  businessRemark?: string;

  // Collateral (Ambit)
  hasCollateral?: boolean;
  collateralAddress?: string;
  propertyAddress?: string;
  collateralPropertyType?: string;
  collateralPropertyArea?: string;
  collateralPropertyUsage?: string;
  collateralValuation?: string;
  collateralRemarks?: string;
  shopOwnership?: string;
  purpose?: string;
  appliedAmount?: number | string;
  quotationAmount?: number | string;
  familyMembers?: Array<{
    name: string;
    age: number | string;
    relationship: string;
    qualification?: string;
    profession?: string;
    occupation?: string;
    isDependent: boolean;
  }>;
  monthlyHouseholdExpenses?: number;
  monthlyHouseholdExpensesAmount?: number | string;
  householdExpenses?: number;
  residenceElectricityDetails?: string;
  residenceNeighborName?: string;
  residenceNeighborFeedback?: string;
  residenceGpsCoords?: string;
  residenceStatus?: string;

  // Ownership sharing pattern (Tata/SBFC): "100%" for sole proprietorship, else user-entered
  sharingPattern?: string;
  // Business Visit
  briefBusinessProfile?: string;
  // Business proof / registration details (GST, Udyam, etc.), user-entered point-wise; line breaks preserved
  businessProofDetails?: string;
  businessVintage?: string;
  previousOccupation?: string;
  reasonToLeave?: string;
  staffCount?: string;
  businessPremiseOwnership?: string;
  factoryInfrastructure?: string;
  stockDetailsValue?: string;
  fixedAndCurrentAssetAnalysis?: string;
  assetCreationThroughBusiness?: string;
  initialBusinessInvestment?: string;
  agriculturalIncomeDetails?: string;
  otherSourceIncomeDetails?: string;
  operationalSavingAnalysis?: string;

  // Co-applicant Business Visit
  hasCoApplicantBusiness?: boolean;
  coApplicantBusinessName?: string;
  coApplicantBriefBusinessProfile?: string;
  coApplicantBusinessVintage?: string;
  coApplicantPreviousOccupation?: string;
  coApplicantReasonToLeave?: string;
  coApplicantStaffCount?: string;
  coApplicantBusinessPremiseOwnership?: string;
  coApplicantFactoryInfrastructure?: string;
  coApplicantStockDetailsValue?: string;
  coApplicantFixedAndCurrentAssetAnalysis?: string;
  coApplicantAssetCreationThroughBusiness?: string;
  coApplicantInitialBusinessInvestment?: string;
  coApplicantAgriculturalIncomeDetails?: string;
  coApplicantOtherSourceIncomeDetails?: string;
  coApplicantOperationalSavingAnalysis?: string;

  // Customers & Suppliers & Banking & Liabilities
  prominentCustomers?: Array<{ name: string; phone: string; remark: string }>;
  // IndusInd Bank: fields only its report asks for, plus the residence property area / value it prints separately
  indusInd?: IndusIndDetails & { residencePropertyArea?: string; residencePropertyValue?: string };
  // Ambit salaried: office colleagues contacted to confirm the applicant's employment
  officeStaffContacts?: Array<{ name: string; phone: string; remark: string }>;
  // Ambit salaried: earning members who share the household expenses (household ÷ this = applicant's share)
  earningMembersCount?: number;
  prominentSuppliers?: Array<{ name: string; phone: string; remark: string }>;
  bankingDetails?: Array<{
    bankName: string;
    branchName: string;
    accountType: string;
    ccOdLimit: string;
    accountNo: string;
    remark: string;
  }>;
  existingLoans?: Array<{
    typeOfLoan: string;
    financerName: string;
    loanAmountLakhs: string;
    emiRs: string;
    tenureYearsMonths: string;
    balanceTenure: string;
    remark: string;
  }>;
  currentObligationSummary?: string;
  // Running-loan count and total monthly EMI typed on the form; set only when the PD officer entered them
  currentObligationCount?: number;
  currentObligationEmi?: number;
  businessGpsCoords?: string;
  businessLocationRemarks?: string;
  businessElectricityDetails?: string;
  businessNeighborName?: string;
  businessNeighborFeedback?: string;
  /** Feedback call outcome; set only for Moneyboxx, Moneyboxx LAP, Ambit and Abhiyan. */
  feedbackCallNote?: string;
  businessStatus?: string;

  // Financial Waterfall & Assessment of Monthly Income
  itemizedSales?: Array<{
    particulars: string;
    businessNotes: string;
    monthly: number;
    yearly: number;
  }>;
  totalSalesMonthly?: number;
  totalSalesYearly?: number;
  // Purchases / cost of goods sold, subtracted from sales to give gross profit (Tata/SBFC income sheet)
  totalPurchasesMonthly?: number;
  totalPurchasesYearly?: number;
  workingDays?: number;

  itemizedExpenses?: Array<{
    particulars: string;
    businessNotes: string;
    monthly: number;
    yearly: number;
  }>;
  totalExpensesMonthly?: number;
  totalExpensesYearly?: number;

  // Co-applicant Financial Assessment
  coApplicantItemizedSales?: Array<{
    particulars: string;
    businessNotes: string;
    monthly: number;
    yearly: number;
  }>;
  coApplicantTotalSalesMonthly?: number;
  coApplicantTotalSalesYearly?: number;
  coApplicantItemizedExpenses?: Array<{
    particulars: string;
    businessNotes: string;
    monthly: number;
    yearly: number;
  }>;
  coApplicantTotalExpensesMonthly?: number;
  coApplicantTotalExpensesYearly?: number;
  coApplicantNetProfitMonthly?: number;
  coApplicantNetProfitYearly?: number;

  netProfitMonthly?: number;
  netProfitYearly?: number;
  existingEmiMonthly?: number;
  existingEmiYearly?: number;
  existingEmiNotes?: string;
  householdExpensesMonthly?: number;
  householdExpensesYearly?: number;
  householdExpensesNotes?: string;
  netDisposalIncomeMonthly?: number;
  netDisposalIncomeYearly?: number;
  comfortableEmiNotes?: string;
  applicantQualification?: string;
  businessNature?: string; // business category, e.g. "Kirana Store"
  residenceMarketValue?: string;
  businessCity?: string;

  // Financial Ratios
  dscrRatio?: number;
  foirPct?: number;
  cibilScore?: number | null;
  riskScore?: number;
  riskLevel?: string;
  strengths?: string[];
  flags?: string[];
  proposedEmi?: number;
  postLoanSurplus?: number;

  // Risk Factor
  riskFactor?: string;

  // AI Narrative Summary
  aiExecutiveSummary?: string;

  // Executive Appraisal Synthesis
  executiveSummary_BorrowerProfile?: string;
  executiveSummary_SalesWaterfall?: string;
  executiveSummary_DebtService?: string;
  executiveSummary_Community?: string;

  // Photos
  photos?: Array<{
    id: string;
    name: string;
    dataUrl: string;
    category: string;
    gps?: { lat: number; lng: number; mapLink?: string };
  }>;

  // Parsed Credit Report Data
  parsedCreditReport?: ParsedCreditReport | null;

  // Godrej Specific Fields
  alternateMobileNumber?: string;
  officeAccessibility?: string;
  tenorRequested?: string;
  marginsAssessed?: string;
  customerGstNo?: string;
  industryType?: string;
  productType?: string;
  onLoanStructure?: string;
  machineryDetailsText?: string;
  keyEmployeeDetailsText?: string;
  groupCompanyDetailsText?: string;
  financialDetailsText?: string;
  otherBusinessPremisesText?: string;
  otherStateGstText?: string;
  familyInvolvedText?: string;

  // Godrej Additional Fields
  godrejStockLevel?: string;
  godrejRoughStockValue?: string;
  godrejLocality?: string;
  godrejOfficeSetup?: string;
  godrejActivityLevel?: string;
  godrejOfficeSize?: string;
  godrejEmployeesSeen?: string;
  godrejThirdPartyConfirmation?: string;
  godrejCourtCasePending?: string;
  godrejThirdPartyComment?: string;
  godrejSeparateDemarcation?: string;
  godrejGstDisplayed?: string;
  godrejPanCard?: string;
  godrejGstinLegalName?: string;
  godrejBusinessRegProof?: string;
  godrejGstinRegDate?: string;
  godrejElectricityBill?: string;
  godrejEmployeeRegister?: string;
  godrejSaleBills?: string;
  godrejOtherRecords?: string;
  godrejStrengths?: Array<{ id: string; text: string }>;
  godrejWeaknesses?: Array<{ id: string; text: string }>;
  finalStatus?: string;
}


import { generateStandardPDReportHTML } from './templates/standardTemplate';
import { generateMoneyboxxPDReportHTML } from './templates/moneyboxxTemplate';
import { generateMoneyboxxLapPDReportHTML } from './templates/moneyboxxLapTemplate';
import { generateSbfcPDReportHTML, generateTataCapitalPDReportHTML } from './templates/sbfcTemplate';
import { generateGodrejPDReportHTML } from './templates/godrejTemplate';
import { generateAbhiyanPDReportHTML, generateAmbitPDReportHTML } from './templates/abhiyanTemplate';
import { generateAmbitSalariedPDReportHTML } from './templates/ambitSalariedTemplate';
import { generateIndusIndPDReportHTML } from './templates/indusindTemplate';

export {
  generateStandardPDReportHTML,
  generateMoneyboxxPDReportHTML,
  generateMoneyboxxLapPDReportHTML,
  generateSbfcPDReportHTML,
  generateGodrejPDReportHTML,
  generateTataCapitalPDReportHTML,
  generateAbhiyanPDReportHTML,
  generateAmbitPDReportHTML,
  generateAmbitSalariedPDReportHTML,
  generateIndusIndPDReportHTML
};

/** Picks the lender's report template from the client name. Used by both print and PDF export. */
export function getReportHTMLForData(data: PDReportPrintData): string {
  const bankLower = (data.clientBankName || '').toLowerCase();
  const isLap = String(data.loanType || '').toUpperCase().includes('LAP') || String(data.productType || '').toUpperCase().includes('LAP');
  if (bankLower.includes('moneyboxx lap') || bankLower.includes('moneyboxxlap') || (bankLower.includes('moneyboxx') && isLap)) {
    return generateMoneyboxxLapPDReportHTML(data);
  }
  if (bankLower.includes('moneyboxx')) return generateMoneyboxxPDReportHTML(data);
  if (bankLower.includes('sbfc')) return generateSbfcPDReportHTML(data);
  if (bankLower.includes('godrej')) return generateGodrejPDReportHTML(data);
  if (bankLower.includes('tata')) return generateTataCapitalPDReportHTML(data);
  if (bankLower.includes('abhiyan')) return generateAbhiyanPDReportHTML(data);
  // The salaried client's name also contains "ambit", so it must be matched first.
  if (bankLower.includes('ambit') && bankLower.includes('salaried')) return generateAmbitSalariedPDReportHTML(data);
  if (bankLower.includes('ambit')) return generateAmbitPDReportHTML(data);
  if (bankLower.includes('indusind')) return generateIndusIndPDReportHTML(data);
  return generateStandardPDReportHTML(data);
}

export function openStandardPDReportPrintWindow(data: PDReportPrintData) {
  openPDReportPrintWindow(getReportHTMLForData(data), data.applicationNumber || 'PDReport');
}

export function openPDReportPrintWindow(htmlContent: string, windowName: string) {
  const newWin = window.open('', '_blank');
  if (newWin) {
    newWin.document.open();
    newWin.document.write(htmlContent);
    newWin.document.close();
    setTimeout(() => {
      newWin.focus();
      newWin.print();
    }, 500);
  } else {
    alert('Please allow popups for this website to print the report.');
  }
}
