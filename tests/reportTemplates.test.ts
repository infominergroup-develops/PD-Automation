import { describe, expect, it } from 'vitest';
import {
  describeCurrentObligation,
  describeStaffCount,
  getReportHTMLForData,
  isProvided,
  reportPhotoSections,
  toReportContacts,
  type PDReportPrintData,
} from '../src/utils/pdReportPrinter';
import { generateAbhiyanPDReportHTML, generateAmbitPDReportHTML } from '../src/utils/templates/abhiyanTemplate';
import { generateGodrejPDReportHTML } from '../src/utils/templates/godrejTemplate';
import { generateMoneyboxxLapPDReportHTML } from '../src/utils/templates/moneyboxxLapTemplate';
import { generateMoneyboxxPDReportHTML } from '../src/utils/templates/moneyboxxTemplate';
import { generateSbfcPDReportHTML, generateTataCapitalPDReportHTML } from '../src/utils/templates/sbfcTemplate';
import { generateStandardPDReportHTML } from '../src/utils/templates/standardTemplate';
import { generateAmbitSalariedPDReportHTML } from '../src/utils/templates/ambitSalariedTemplate';
import { coverLogoBase64 } from '../src/images/logoBase64';
import { maheshLogoBase64 } from '../src/images/maheshLogoBase64';

const TEMPLATES: Record<string, (data: PDReportPrintData) => string> = {
  standard: generateStandardPDReportHTML,
  abhiyan: generateAbhiyanPDReportHTML,
  ambit: generateAmbitPDReportHTML,
  godrej: generateGodrejPDReportHTML,
  moneyboxx: generateMoneyboxxPDReportHTML,
  moneyboxxLap: generateMoneyboxxLapPDReportHTML,
  sbfc: generateSbfcPDReportHTML,
  tata: generateTataCapitalPDReportHTML,
};

// Every template, including the salaried one (which lists office staff instead of customers)
const ALL_TEMPLATES: Record<string, (data: PDReportPrintData) => string> = {
  ...TEMPLATES,
  ambitSalaried: generateAmbitSalariedPDReportHTML,
};

// Lenders whose reports print the feedback call note
const FEEDBACK_CALL_TEMPLATES = new Set([
  generateMoneyboxxPDReportHTML,
  generateMoneyboxxLapPDReportHTML,
  generateAbhiyanPDReportHTML,
  generateAmbitPDReportHTML,
  generateAmbitSalariedPDReportHTML,
]);

const minimalReport = { applicantName: 'Asha Verma' } as PDReportPrintData;

const fullReport = {
  companyHeader: { name: 'Infominers', cin: 'U00000UP2020PTC000000', designation: 'Risk Advisors', address: 'Agra' },
  clientBankName: 'Test Bank',
  applicationNumber: 'APP-2026-001',
  statusOfCase: 'Positive',
  visitDate: '01-10-2026',
  reportDate: '02-10-2026',
  applicantName: 'Asha Verma',
  applicantPhone: '9876543210',
  firmName: 'Verma General Store',
  coApplicants: [],
  executiveName: 'Ravi Kumar',
  reportedBy: 'Harry',
  staffCount: '2 external staff/labour engaged. Business operations are managed by Applicant, Son.',
  prominentCustomers: [{ name: 'Sharma Traders', phone: '9999999999', remark: 'Regular buyer, pays on time' }],
  prominentSuppliers: [{ name: 'Gupta Wholesale', phone: '8888888888', remark: 'Supplies monthly on credit' }],
} as unknown as PDReportPrintData;

/** Rendered HTML reduced to its visible text, so assertions don't depend on markup. */
const visibleText = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

describe.each(Object.entries(ALL_TEMPLATES))('%s report template', (_name, generate) => {
  it('renders with only the required fields', () => {
    expect(() => generate(minimalReport)).not.toThrow();
  });

  it('never prints placeholder artefacts from missing data', () => {
    for (const data of [minimalReport, fullReport]) {
      const text = visibleText(generate(data));
      expect(text).not.toMatch(/\bundefined\b|\bNaN\b|\[object Object\]/);
    }
  });

  it('includes the applicant', () => {
    expect(visibleText(generate(fullReport))).toContain('Asha Verma');
  });

  it('prints the feedback call note only when one is given', () => {
    const note = "Feedback call could not be completed as the applicant's number was unreachable.";
    expect(visibleText(generate({ ...minimalReport, feedbackCallNote: note })).includes(note)).toBe(
      FEEDBACK_CALL_TEMPLATES.has(generate),
    );
    expect(visibleText(generate(minimalReport))).not.toContain('Feedback Call');
  });

  it('prints an additional address only when one is given', () => {
    const withAddress = {
      ...minimalReport,
      businessAddress: 'Shop 4, Agra',
      additionalAddresses: [' ', 'Godown 7, Mathura'],
    };
    const text = visibleText(generate(withAddress));
    expect(text).toContain('Additional Address Godown 7, Mathura');
    expect(text.indexOf('Shop 4, Agra')).toBeLessThan(text.indexOf('Godown 7, Mathura'));
    expect(visibleText(generate({ ...minimalReport, additionalAddresses: ['', '  '] }))).not.toContain(
      'Additional Address',
    );
  });
});

describe.each(Object.entries(TEMPLATES))('%s report template', (_name, generate) => {
  it('includes the prominent customer', () => {
    expect(visibleText(generate(fullReport))).toContain('Sharma Traders');
  });
});

// Godrej's buyer/supplier table has no remark column, so it is left out here
describe.each(Object.entries(TEMPLATES).filter(([name]) => name !== 'godrej'))(
  '%s report template',
  (_name, generate) => {
    it('prints the prominent customer remark', () => {
      expect(visibleText(generate(fullReport))).toContain('Regular buyer, pays on time');
    });
  },
);

describe('Godrej report', () => {
  it('prints the chosen final status as the recommendation', () => {
    const text = visibleText(generateGodrejPDReportHTML({ ...fullReport, finalStatus: 'REFER TO CREDIT' }));
    expect(text).toContain('Final Recommendation REFER TO CREDIT');
    expect(text).toContain('Final Status REFER TO CREDIT');
  });
});

describe('Tata Capital / SBFC report', () => {
  it.each([
    ['tata', generateTataCapitalPDReportHTML],
    ['sbfc', generateSbfcPDReportHTML],
  ])('%s prints case status, Reported By and Executive Name separately', (_name, generate) => {
    const text = visibleText(generate({ ...fullReport, statusOfCase: 'Refer to Credit' }));
    expect(text).toContain('Case Status Refer to Credit');
    expect(text).toContain('Reported By Harry');
    expect(text).toContain('Executive Name Ravi Kumar');
  });
});

describe('Moneyboxx LAP report', () => {
  it('prints the staff summary sentence from the form', () => {
    expect(visibleText(generateMoneyboxxLapPDReportHTML(fullReport))).toContain(
      'Number of staffs 2 external staff/labour engaged. Business operations are managed by Applicant, Son.',
    );
  });

  it('describes a bare staff number as a sentence', () => {
    const text = visibleText(generateMoneyboxxLapPDReportHTML({ ...fullReport, staffCount: '4' }));
    expect(text).toContain('The business employs 4 staff members.');
  });

  it('leaves out every collateral row when collateral is No', () => {
    const withCollateral = visibleText(generateMoneyboxxLapPDReportHTML({ ...fullReport, hasCollateral: true }));
    expect(withCollateral).toContain('Collateral Property details');
    const text = visibleText(generateMoneyboxxLapPDReportHTML({ ...fullReport, hasCollateral: false }));
    expect(text).not.toContain('Collateral Property details');
    expect(text).not.toContain('Address of the collateral property');
  });
});

describe('toReportContacts', () => {
  it('carries the form feedback into the report remark and drops blank rows', () => {
    expect(
      toReportContacts([
        { name: 'Sharma Traders', phone: '9999999999', feedback: 'Pays on time' },
        { name: 'Old Record', remark: 'Saved before the rename' },
        { name: '  ', phone: '1', feedback: 'blank name' },
      ]),
    ).toEqual([
      { name: 'Sharma Traders', phone: '9999999999', remark: 'Pays on time' },
      { name: 'Old Record', phone: '', remark: 'Saved before the rename' },
    ]);
  });
});

describe('isProvided', () => {
  it.each([
    ['Shop meter in applicant name', true],
    ['Not provided', false],
    ['  ', false],
    [undefined, false],
    [null, false],
  ])('%j → %s', (value, expected) => {
    expect(isProvided(value)).toBe(expected);
  });
});

describe('describeStaffCount', () => {
  it.each([
    ['2 external staff/labour engaged.', '2 external staff/labour engaged.'],
    ['4', 'The business employs 4 staff members.'],
    [3, 'The business employs 3 staff members.'],
    ['0', 'He is self-employed and operates the business by himself.'],
    ['Not provided', 'He is self-employed and operates the business by himself.'],
    [undefined, 'He is self-employed and operates the business by himself.'],
  ])('%j → %s', (input, expected) => {
    expect(describeStaffCount(input)).toBe(expected);
  });
});

describe('form fields reach the report rows that display them', () => {
  const businessDetails = {
    ...fullReport,
    businessPremiseOwnership: 'Business is being operated from rented premises.',
    factoryInfrastructure: 'The business setup comprises 02 flour mills (10 HP).',
    stockDetailsValue: 'The estimated value of observed stock (wheat) is approximately ₹40000.',
    machineryDetailsText: '02 flour mills and 01 weighing scale.',
    otherSourceIncomeDetails: 'Applicant has other income sources: Rent (₹5,000 Monthly)',
    businessLocationRemarks: 'Coordinates matched the shop front.',
  } as PDReportPrintData;

  it.each([
    ['moneyboxxLap', generateMoneyboxxLapPDReportHTML],
    ['abhiyan', generateAbhiyanPDReportHTML],
  ])('%s prints premises, assets, stock, machinery, other income and GPS remarks', (_name, generate) => {
    const text = visibleText(generate(businessDetails));
    expect(text).toContain('Business is being operated from rented premises.');
    expect(text).toContain('The business setup comprises 02 flour mills (10 HP).');
    expect(text).toContain('The estimated value of observed stock (wheat) is approximately ₹40000.');
    expect(text).toContain('02 flour mills and 01 weighing scale.');
    expect(text).toContain('Applicant has other income sources: Rent (₹5,000 Monthly)');
    expect(text).toContain('Coordinates matched the shop front.');
  });

  it('standard report shows the uploaded bureau score, never an invented one', () => {
    expect(visibleText(generateStandardPDReportHTML(fullReport))).not.toContain('748');
    expect(visibleText(generateStandardPDReportHTML({ ...fullReport, cibilScore: 712 }))).toContain(
      'CIBIL Bureau Score 712',
    );
  });
});

describe('cover page branding', () => {
  const coverOf = (html: string) => html.slice(html.indexOf('<div class="exec-page">'), html.indexOf('Cover Page'));
  const mahesh = {
    ...fullReport,
    companyHeader: { id: 'mahesh', name: 'Mahesh & Company', cin: '', designation: '', address: '' },
  };
  const infominer = {
    ...fullReport,
    companyHeader: { id: 'infominers', name: 'Infominer Services Pvt. Ltd.', cin: '', designation: '', address: '' },
  };

  it.each(Object.entries(ALL_TEMPLATES))('%s: Mahesh & Company gets its own logo and name', (_name, generate) => {
    const cover = coverOf(generate(mahesh));
    expect(cover).toContain(maheshLogoBase64);
    expect(cover).not.toContain(coverLogoBase64);
    expect(cover).toContain('Mahesh & Company');
  });

  it.each(Object.entries(ALL_TEMPLATES))('%s: Infominer keeps the Infominer logo', (_name, generate) => {
    const html = generate(infominer);
    expect(coverOf(html)).toContain(coverLogoBase64);
    expect(html).not.toContain(maheshLogoBase64);
  });
});

describe('Tata / SBFC net profit (A − B)', () => {
  const sales = [{ particulars: 'Government civil contract work', monthly: 590000, yearly: 7080000 }];
  const expenses = [
    { particulars: 'Construction materials & labour', monthly: 430700, yearly: 5168400 },
    { particulars: 'Electricity', monthly: 4500, yearly: 54000 },
    { particulars: 'Salaries', monthly: 70000, yearly: 840000 },
    { particulars: 'Travel', monthly: 3500, yearly: 42000 },
  ];
  // The Financials tab derives its own figure (COGS margin + operating expenses); it must not leak into this row
  const data = {
    ...fullReport,
    itemizedSales: sales,
    itemizedExpenses: expenses,
    netProfitMonthly: 150000,
    netProfitYearly: 1800000,
  } as PDReportPrintData;

  it.each([
    ['tata', generateTataCapitalPDReportHTML],
    ['sbfc', generateSbfcPDReportHTML],
  ])('%s prints sales minus the listed expenses for both month and year', (_name, generate) => {
    const html = generate(data);
    const row = html.slice(
      html.indexOf('Net Profit Per month (A - B - C)'),
      html.indexOf('Net Profit Per month (A - B - C)') + 600,
    );
    // No purchases in this data, so net profit = sales − operating expenses
    expect(row).toContain('₹81,300');
    expect(row).toContain('₹9,75,600');
    expect(row).not.toContain('₹18,00,000');
  });
});

describe('Tata / SBFC income sheet: gross profit from purchases', () => {
  const data = {
    ...fullReport,
    itemizedSales: [{ particulars: 'Turnover', monthly: 500000, yearly: 6000000 }],
    itemizedExpenses: [{ particulars: 'Salary, rent & utilities', monthly: 100000, yearly: 1200000 }],
    totalPurchasesMonthly: 200000,
    totalPurchasesYearly: 2400000,
  } as PDReportPrintData;

  it.each([
    ['tata', generateTataCapitalPDReportHTML],
    ['sbfc', generateSbfcPDReportHTML],
  ])('%s shows purchases, gross profit with margin, and net profit with net margin', (_name, generate) => {
    const html = generate(data);
    const gp = html.slice(html.indexOf('Gross Profit (A - B)'), html.indexOf('Gross Profit (A - B)') + 600);
    expect(gp).toContain('₹3,00,000'); // 500,000 − 200,000
    expect(gp).toContain('₹36,00,000'); // 6,000,000 − 2,400,000
    expect(gp).toContain('Gross Margin: 60%');
    const purch = html.slice(
      html.indexOf('Purchases / Cost of Goods Sold (B)'),
      html.indexOf('Purchases / Cost of Goods Sold (B)') + 600,
    );
    expect(purch).toContain('₹2,00,000');
    const np = html.slice(
      html.indexOf('Net Profit Per month (A - B - C)'),
      html.indexOf('Net Profit Per month (A - B - C)') + 600,
    );
    expect(np).toContain('₹2,00,000'); // 300,000 gross − 100,000 expenses
    expect(np).toContain('Net Margin: 40%');
  });
});

describe('Abhiyan met person during visit', () => {
  it('shows the persons-met value from the form verbatim, not applicant & co-applicant', () => {
    const data = {
      ...fullReport,
      applicantName: 'Asha Verma',
      coApplicantName: 'Ramesh Verma',
      coApplicantRelation: 'Husband',
      metPersonName: 'Sunita Devi (Mother) & Asha Verma (Self)',
    } as PDReportPrintData;
    const html = generateAbhiyanPDReportHTML(data);
    expect(html).toContain('Sunita Devi (Mother) & Asha Verma (Self)');
    // The old hardcoded "Applicant & CoApplicant ( Relation )" form must be gone
    expect(html).not.toContain('Asha Verma & Ramesh Verma ( Husband )');
  });
});

describe('Abhiyan net disposal income', () => {
  it('derives net profit and net disposal from printed rows, not the Financials tab figure', () => {
    const data = {
      ...fullReport,
      itemizedSales: [{ particulars: 'Turnover', monthly: 590000, yearly: 7080000 }],
      itemizedExpenses: [
        { particulars: 'Materials & labour', monthly: 430700, yearly: 5168400 },
        { particulars: 'Electricity', monthly: 4500, yearly: 54000 },
        { particulars: 'Salaries', monthly: 70000, yearly: 840000 },
        { particulars: 'Travel', monthly: 3500, yearly: 42000 },
      ],
      existingEmiMonthly: 10000,
      existingEmiYearly: 120000,
      householdExpensesMonthly: 20000, // Waterfall "Household Expenses (₹/mo)"
      // A co-applicant business must NOT inflate the applicant's own net disposal row
      hasCoApplicantBusiness: true,
      coApplicantName: 'Ramesh',
      coApplicantItemizedSales: [{ particulars: 'Shop', monthly: 100000, yearly: 1200000 }],
      coApplicantItemizedExpenses: [{ particulars: 'Costs', monthly: 40000, yearly: 480000 }],
      // The Financials tab's separately derived figure must not leak in
      netProfitYearly: 1800000,
    } as PDReportPrintData;
    const html = generateAbhiyanPDReportHTML(data);
    const npRow = html.slice(
      html.indexOf('Net Profit Per month(A- B)'),
      html.indexOf('Net Profit Per month(A- B)') + 400,
    );
    expect(npRow).toContain('81,300');
    expect(npRow).toContain('9,75,600');
    expect(npRow).not.toContain('18,00,000');
    // The Less: Existing EMI row must show both monthly and yearly, so the subtraction reads completely
    const emiRow = html.slice(html.indexOf('Less: Existing EMI'), html.indexOf('Less: Existing EMI') + 400);
    expect(emiRow).toContain('10,000');
    expect(emiRow).toContain('1,20,000');
    const ndRow = html.slice(html.indexOf('Net Disposal Income'), html.indexOf('Net Disposal Income') + 400);
    // Applicant-only: 81,300 − 10,000 EMI − 20,000 household (co-applicant's 60,000 must not be added)
    expect(ndRow).toContain('51,300');
    expect(ndRow).toContain('6,15,600'); // 9,75,600 − 1,20,000 − 2,40,000
    expect(ndRow).not.toContain('1,11,300'); // would be the inflated figure if co-applicant were included
  });
});

describe('Tata / SBFC business proof details', () => {
  it('renders user-entered proof text with line breaks preserved', () => {
    const data = {
      ...fullReport,
      businessProofDetails:
        'GSTIN/UIN: 23AKVPG6612M1ZS\nLegal Name of Business: Mr. Chand Hussain\nTrade Name: Siya Trader',
    } as PDReportPrintData;
    const html = generateTataCapitalPDReportHTML(data);
    expect(html).toContain(
      'GSTIN/UIN: 23AKVPG6612M1ZS<br/>Legal Name of Business: Mr. Chand Hussain<br/>Trade Name: Siya Trader',
    );
  });
  it('falls back to the default proof line when none is given', () => {
    const html = generateSbfcPDReportHTML(fullReport);
    expect(html).toContain('Applicant has shared Udyam / GST / Utility bills as proof of business.');
  });
});

describe('Tata / SBFC office/factory infrastructure', () => {
  it('uses the provided infrastructure summary when given', () => {
    const data = {
      ...fullReport,
      factoryInfrastructure:
        "Desk, Chairs, CCTV cameras, and other similar assets were observed in the applicant's business setup.",
    } as PDReportPrintData;
    const html = generateTataCapitalPDReportHTML(data);
    expect(html).toContain('Desk, Chairs, CCTV cameras, and other similar assets were observed');
  });
  it('falls back to the default infrastructure line when not provided', () => {
    const html = generateSbfcPDReportHTML({ ...fullReport, factoryInfrastructure: undefined } as PDReportPrintData);
    expect(html).toContain('Desk, chairs, fans, weight scales, furniture racks');
  });
});

describe('Tata / SBFC report dates', () => {
  it('shows the selected initiation, visit and report dates (formatted DD-MM-YYYY)', () => {
    const data = {
      ...fullReport,
      caseInitiationDate: '2026-10-01',
      visitDate: '2026-10-05',
      reportDate: '2026-10-08',
    } as PDReportPrintData;
    const html = generateTataCapitalPDReportHTML(data);
    expect(html).toContain('01-10-2026'); // initiation
    expect(html).toContain('05-10-2026'); // visit
    expect(html).toContain('08-10-2026'); // report
    // The visit date must not stand in for the report date anymore
    expect(html).not.toContain(
      '>Report date</td>\n            <td style="width:50%; border:none; border-left:1px solid #000;">05-10-2026',
    );
  });
});

describe('Ambit / Abhiyan lender name on the report', () => {
  it('Ambit report addresses "Ambit Finvest", not "Ambit Capital Private Limited"', () => {
    const html = generateAmbitPDReportHTML(fullReport);
    expect(html).toContain('To,<br/>Ambit Finvest<br/>');
    expect(html).not.toContain('Ambit Capital Private Limited');
  });
  it('Abhiyan report keeps "Abhiyan Capital Private Limited"', () => {
    const html = generateAbhiyanPDReportHTML(fullReport);
    expect(html).toContain('To,<br/>Abhiyan Capital Private Limited<br/>');
  });
});

describe('Ambit / Abhiyan household expenses note', () => {
  it('uses the user-entered household expenses note from the Waterfall section', () => {
    const data = {
      ...fullReport,
      householdExpensesNotes: '1 earning member; monthly household expenses ₹12,000.',
    } as PDReportPrintData;
    const html = generateAmbitPDReportHTML(data);
    expect(html).toContain('1 earning member; monthly household expenses ₹12,000.');
  });
  it('falls back to the generated sentence when no note is given', () => {
    const html = generateAmbitPDReportHTML({ ...fullReport, householdExpensesNotes: '' } as PDReportPrintData);
    expect(html).toContain('earning members, and the total monthly household expenses are');
  });
});

describe('Tata / SBFC sharing pattern', () => {
  it('shows the user-entered sharing pattern for non-proprietorship', () => {
    const html = generateTataCapitalPDReportHTML({
      ...fullReport,
      sharingPattern: 'Partner A 60% / Partner B 40%',
    } as PDReportPrintData);
    expect(html).toContain('Sharing pattern');
    expect(html).toContain('Partner A 60% / Partner B 40%');
  });
  it('defaults to 100% when no sharing pattern is provided', () => {
    const html = generateSbfcPDReportHTML({ ...fullReport, sharingPattern: undefined } as PDReportPrintData);
    expect(html).toContain('>100%</td>');
  });
});

describe('SBFC distance line', () => {
  it('omits the whole distance row on SBFC but keeps it on Tata', () => {
    const sbfc = generateSbfcPDReportHTML(fullReport);
    const tata = generateTataCapitalPDReportHTML(fullReport);
    expect(sbfc).not.toContain('Distance from');
    expect(tata).toContain('Distance from Tata Capital Office');
  });
});

describe('Ambit electricity plotting by address', () => {
  it('does NOT cross-fill when business and residence addresses differ', () => {
    const data = {
      ...fullReport,
      businessAddress: '12 Market Road, Agra',
      residenceAddress: '88 Civil Lines, Agra',
      businessElectricityDetails: 'Electricity verified (Supplier: UPPCL, Consumer No: B-111), Monthly Bill: ₹3,000',
      residenceElectricityDetails: 'Not provided',
    } as PDReportPrintData;
    const html = generateAmbitPDReportHTML(data);
    // residence section must NOT borrow the business meter
    expect(html).not.toContain('Consumer No: B-111), Monthly Bill: ₹3,000</td>\n    </tr>\n    \n    <tr>');
    expect(html).toContain('UPPCL, Consumer No: B-111'); // business section still shows it
  });
  it('cross-fills when addresses are the same', () => {
    const data = {
      ...fullReport,
      businessAddress: '12 Market Road, Agra',
      residenceAddress: '12 Market Road, Agra',
      businessElectricityDetails: 'Electricity verified (Supplier: UPPCL, Consumer No: SAME-1), Monthly Bill: ₹2,000',
      residenceElectricityDetails: 'Not provided',
    } as PDReportPrintData;
    const html = generateAmbitPDReportHTML(data);
    expect((html.match(/SAME-1/g) || []).length).toBeGreaterThanOrEqual(2);
  });
});

describe('Ambit Finvest (Salaried) report', () => {
  // Worked example from the lender's salaried format
  const salaried = {
    ...fullReport,
    clientBankName: 'Ambit Finvest (Salaried)',
    applicantName: 'Mr. Shankar Kaushik',
    firmName: 'M/s Tata Motors Pvt. Ltd',
    appliedAmount: 1500000,
    loanType: 'LAP',
    businessAddress: 'Tata Motors, Lucknow 226010',
    coApplicants: [{ name: 'Mrs. Meera Yadav', relation: 'Wife', mobileNumber: '9000000000' }],
    itemizedSales: [
      {
        particulars: 'Income from office',
        businessNotes: 'Technician since September 2008',
        monthly: 70000,
        yearly: 840000,
      },
    ],
    itemizedExpenses: [
      { particulars: 'Transport Expense', businessNotes: 'As required', monthly: 5000, yearly: 60000 },
    ],
    householdExpensesMonthly: 10000,
    householdExpensesNotes: '',
    earningMembersCount: 2,
    officeStaffContacts: [{ name: 'Mr. Dileep Patel', phone: '9935214271', remark: 'Confirmed employment' }],
    parsedCreditReport: {
      accounts: [
        {
          applicantName: 'Mr. Shankar Kaushik',
          accountType: 'Personal Loan',
          creditGrantor: 'HDFC',
          instalmentAmount: 1424,
        },
        {
          applicantName: 'Mrs. Meera Yadav',
          accountType: 'Gold Loan',
          creditGrantor: 'Muthoot',
          instalmentAmount: 10594,
        },
      ],
    },
  } as unknown as PDReportPrintData;
  const text = visibleText(generateAmbitSalariedPDReportHTML(salaried));

  it('is chosen for the salaried client and not for business Ambit', () => {
    expect(getReportHTMLForData(salaried)).toContain('Office visit of');
    expect(getReportHTMLForData({ ...salaried, clientBankName: 'Ambit Finvest' })).not.toContain('Office visit of');
  });

  it('prints the salaried top sheet', () => {
    expect(text).toContain('Ambit Finvest Pvt. Ltd.');
    expect(text).toContain('Office firm name');
    expect(text).toContain('M/s Tata Motors Pvt. Ltd');
    expect(text).toContain('Address of the Office');
    expect(text).toContain('15 Lakh');
    expect(text).toContain('Mrs. Meera Yadav (Wife)');
  });

  it('lists office staff instead of customers and suppliers', () => {
    expect(text).toContain('Mr. Dileep Patel');
    expect(text).not.toContain('Sharma Traders');
    expect(text).not.toContain('Gupta Wholesale');
  });

  it("deducts only the applicant's share of household expenses", () => {
    expect(text).toContain('two earning members');
    expect(text).toMatch(/Net Profit Per month\(A- B\)\s*65,000\s*7,80,000/);
    expect(text).toMatch(/Less: Existing Household Expenses.*?5,000\s*60,000/);
    expect(text).toMatch(/Net Disposal Income.*?60,000\s*7,20,000/);
    expect(text).toContain('As Per Ambit Finvest');
  });

  it('splits CRIF obligations between applicant and co-applicant', () => {
    expect(text).toContain(
      'The applicant currently has 01 running obligations, the amount of which is Rs. 1,424/- per month.',
    );
    expect(text).toContain(
      'The co-applicant currently has 01 running obligations, the amount of which is Rs. 10,594/- per month.',
    );
  });
});

describe('Godrej report', () => {
  it('prints the city captured in the Godrej panel', () => {
    const html = generateGodrejPDReportHTML({ ...fullReport, businessCity: 'Agra' } as PDReportPrintData);
    expect(visibleText(html)).toMatch(/City\s+Agra/);
  });
});

describe('Abhiyan income sheet: net income after all deductions', () => {
  const base = {
    ...fullReport,
    itemizedSales: [{ particulars: 'Retail sales', businessNotes: '', monthly: 100000, yearly: 1200000 }],
    itemizedExpenses: [{ particulars: 'Operating expenses', businessNotes: '', monthly: 40000, yearly: 480000 }],
    householdExpensesMonthly: 12000, // Waterfall "Household Expenses (₹/mo)"
    householdExpensesYearly: 144000,
    monthlyHouseholdExpensesAmount: 8000, // residence-visit field; must not drive the income sheet
    householdExpensesNotes: '',
    existingEmiMonthly: 2000,
  } as unknown as PDReportPrintData;
  const sheet = (data: PDReportPrintData) => {
    const text = visibleText(generateAbhiyanPDReportHTML(data));
    return text.slice(text.indexOf('Net Profit Per month(A- B)'), text.indexOf('Comfortable Monthly EMI'));
  };

  it('deducts the Waterfall household expenses, not the residence-visit figure', () => {
    expect(sheet(base)).toMatch(/Less: Existing Household Expenses.*?12,000\s+1,44,000/);
  });

  it('net disposal = net profit − EMI − household (manual loans, no CRIF)', () => {
    const text = sheet(base);
    expect(text).toMatch(/Net Profit Per month\(A- B\)\s+60,000\s+7,20,000/);
    expect(text).toContain('Rs. 2,000/- per month.');
    expect(text).not.toContain('As per CRIF Report');
    expect(text).toMatch(/Net Disposal Income.*?46,000\s+5,52,000/);
  });

  it('takes the EMI from the active CRIF accounts when a credit report is attached', () => {
    const withCrif = {
      ...base,
      parsedCreditReport: {
        accounts: [
          {
            applicantName: 'Asha Verma',
            accountType: 'Business Loan',
            creditGrantor: 'HDFC',
            instalmentAmount: 5000,
            status: 'Active',
          },
          {
            applicantName: 'Asha Verma',
            accountType: 'Gold Loan',
            creditGrantor: 'Muthoot',
            instalmentAmount: 3000,
            status: 'Closed',
          },
        ],
      },
    } as unknown as PDReportPrintData;
    const text = sheet(withCrif);
    expect(text).toContain(
      'The applicant currently has 01 running obligations, the amount of which is Rs. 5,000/- per month. ( As per CRIF Report )',
    );
    expect(text).toMatch(/Less: Existing EMI.*?5,000\s+60,000/);
    expect(text).toMatch(/Net Disposal Income.*?43,000\s+5,16,000/);
  });
});

describe('Current obligation entered as loan count + total EMI', () => {
  const SENTENCE =
    'The applicant currently has 3 running obligations, the amount of which is Rs. 42105/- per month. ( As per CRIF Report )';

  it('builds the fixed sentence from the two numbers', () => {
    expect(describeCurrentObligation(3, 42105)).toBe(SENTENCE);
    expect(describeCurrentObligation(0, 0)).toBe('The applicant currently has no running obligations.');
  });

  const entered = {
    ...fullReport,
    itemizedSales: [{ particulars: 'Retail sales', businessNotes: '', monthly: 100000, yearly: 1200000 }],
    itemizedExpenses: [{ particulars: 'Operating expenses', businessNotes: '', monthly: 10000, yearly: 120000 }],
    householdExpensesMonthly: 12000,
    existingEmiMonthly: 42105,
    currentObligationCount: 3,
    currentObligationEmi: 42105,
    currentObligationSummary: SENTENCE,
    // A CRIF report is attached too, but the officer's entered figures take precedence
    parsedCreditReport: { accounts: [{ applicantName: 'Asha Verma', instalmentAmount: 5000, status: 'Active' }] },
  } as unknown as PDReportPrintData;

  it('Abhiyan/Ambit: prints the sentence in Less: Existing EMI and deducts the entered total', () => {
    const text = visibleText(generateAbhiyanPDReportHTML(entered));
    expect(text).toMatch(
      new RegExp('Less: Existing EMI\\s+' + SENTENCE.replace(/[().]/g, '\\$&') + '\\s+42,105\\s+5,05,260'),
    );
    // 90,000 − 42,105 − 12,000
    expect(text).toMatch(/Net Disposal Income.*?35,895\s+4,30,740/);
  });

  it.each([
    ['moneyboxx', generateMoneyboxxPDReportHTML],
    ['moneyboxxLap', generateMoneyboxxLapPDReportHTML],
    ['standard', generateStandardPDReportHTML],
  ] as const)('%s: prints the sentence in Less: Existing EMI', (_name, generate) => {
    expect(visibleText(generate(entered))).toContain(SENTENCE);
  });

  it('an explicit "Existing EMI Notes" override still wins where a report supports it', () => {
    const text = visibleText(
      generateMoneyboxxPDReportHTML({ ...entered, existingEmiNotes: 'Custom EMI remark' } as PDReportPrintData),
    );
    expect(text).toContain('Custom EMI remark');
  });

  it('without entered figures the reports keep their previous behaviour', () => {
    const {
      currentObligationCount: _c,
      currentObligationEmi: _e,
      ...rest
    } = entered as unknown as Record<string, unknown>;
    const text = visibleText(
      generateAbhiyanPDReportHTML({
        ...rest,
        currentObligationSummary: 'Not provided',
      } as unknown as PDReportPrintData),
    );
    expect(text).toContain('Rs. 5,000/- per month. ( As per CRIF Report )');
  });
});

describe('Report photos by section', () => {
  const photo = (id: string, category: string, name: string) => ({
    id,
    name,
    dataUrl: `data:image/png;base64,${id}`,
    category,
  });
  const photos = [
    photo('k1', 'KYC PHOTOS', 'PAN card'),
    photo('c1', 'Collateral Documents', 'Sale deed'),
    photo('c2', 'Collateral Documents', 'Property tax receipt'),
    photo('o1', 'Field Proof', 'Old untagged photo'),
  ];

  it('groups photos in section order, leaving out empty sections', () => {
    const sections = reportPhotoSections(photos);
    expect(sections.map((s) => s.title)).toEqual(['KYC Photos', 'Collateral Documents', 'Other Photos']);
    expect(sections[1].photos.map((p) => p.name)).toEqual(['Sale deed', 'Property tax receipt']);
  });

  it('lets a lender rename a section', () => {
    expect(
      reportPhotoSections([photo('b1', 'BUSINESS VISIT PHOTO', 'Desk')], {
        'BUSINESS VISIT PHOTO': 'Office Visit Photos',
      })[0].title,
    ).toBe('Office Visit Photos');
  });

  it.each(Object.entries(ALL_TEMPLATES))(
    '%s prints only the sections that have photos, with their names',
    (_name, generate) => {
      const text = visibleText(generate({ ...fullReport, photos } as PDReportPrintData));
      expect(text).toMatch(/KYC Photos/i);
      expect(text).toContain('Collateral Documents');
      expect(text).not.toMatch(/Residence Visit Photos/i);
      expect(text).not.toMatch(/Collateral Photos/i);
      const html = generate({ ...fullReport, photos } as PDReportPrintData);
      for (const p of photos) expect(html).toContain(p.dataUrl);
    },
  );

  it.each(Object.entries(ALL_TEMPLATES))('%s prints no photo section when there are no photos', (_name, generate) => {
    const text = visibleText(generate({ ...fullReport, photos: [] } as PDReportPrintData));
    expect(text).not.toMatch(/KYC Photos|Collateral Documents|Other Photos/i);
  });
});
