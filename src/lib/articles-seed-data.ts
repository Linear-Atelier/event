type LexicalNode = Record<string, unknown>

function textNode(text: string, format = 0): LexicalNode {
  return {
    detail: 0,
    format,
    mode: 'normal',
    style: '',
    text,
    type: 'text',
    version: 1,
  }
}

function paragraph(children: LexicalNode[] | string): LexicalNode {
  const nodes = typeof children === 'string' ? [textNode(children)] : children
  return {
    children: nodes,
    direction: 'ltr',
    format: '',
    indent: 0,
    type: 'paragraph',
    version: 1,
    textFormat: 0,
    textStyle: '',
  }
}

function p(text: string): LexicalNode {
  return paragraph(text)
}

function boldP(prefix: string, body: string): LexicalNode {
  return paragraph([textNode(prefix, 1), textNode(body, 0)])
}

function proviso(text: string): LexicalNode {
  return paragraph([textNode(text, 2)])
}

function bulletList(items: string[]): LexicalNode {
  return {
    children: items.map((item, idx) => ({
      children: [textNode(item)],
      direction: 'ltr',
      format: '',
      indent: 0,
      type: 'listitem',
      value: idx + 1,
      version: 1,
    })),
    direction: 'ltr',
    format: '',
    indent: 0,
    listType: 'bullet',
    start: 1,
    tag: 'ul',
    type: 'list',
    version: 1,
  }
}

function doc(...nodes: LexicalNode[]) {
  return {
    root: {
      children: nodes,
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      type: 'root',
      version: 1,
    },
  }
}

function multi(...paragraphs: string[]) {
  return doc(...paragraphs.map((line) => p(line)))
}

export const ASSOCIATION_ARTICLES_SEED = {
  organizationName: 'THE ALL-INDIA ANGLO-INDIAN ASSOCIATION',
  documentTitle: 'Amended Memorandum and Articles of Association',
  registrationAct: 'Registered under the Societies Registration Act XXI of 1860',
  registrationNumber: 'Registration No: S-888 - Year 1955-56',
  editionLabel: 'REPRINTED February 2019',
  registeredOffice: 'N-74, Bombay Life Building, Connaught Circus, New Delhi-110001',
  adminOffice: '2/1 Turf Road, 2nd floor, Kolkata 700025',
  quickFacts: [
    { label: 'Financial Year', value: '1 April to 31 March', articleRef: '1' },
    { label: 'Minimum Membership Age', value: 'Above 15 years (JSM 15–18, SSM 18–22, IM 22+)', articleRef: '5' },
    { label: 'Voting & Election Eligibility', value: '3+ months standing, age 18+, dues paid 8 days prior', articleRef: '34' },
    { label: 'Branch AGM Window', value: 'Between April and August each year', articleRef: '96' },
    { label: 'Branch AGM Notice', value: 'At least 14 clear days (Appendix IV)', articleRef: '96' },
    { label: 'Branch AGM Quorum', value: '50 members or 20% of Branch Roll (whichever is less)', articleRef: '99' },
    { label: 'Proxy Deposit Deadline', value: 'Not less than 72 hours before meeting', articleRef: '40' },
    { label: 'Head Office Remittance', value: 'Quarterly: 15 Jun, 15 Sep, 15 Dec, 15 Mar', articleRef: '110' },
  ],
  memorandumClauses: [
    {
      clauseNumber: '1',
      title: 'Name of Association',
      content: multi(
        'The Name of the Association is "The All-India Anglo-Indian Association".',
      ),
    },
    {
      clauseNumber: '2',
      title: 'Registered and Administrative Offices',
      content: multi(
        'The Registered Office of the Association is situated at N-74, Bombay Life Building, Connaught Circus, New Delhi – 110001; and its Administrative Office is situated at 2/1 Turf Road, 2nd floor, Kolkata 700025.',
      ),
    },
    {
      clauseNumber: '3',
      title: 'Objects',
      content: multi(
        'The Association has been formed to watch over and protect the interests and promote the welfare of Anglo-Indians in India and others associated with them by community of sympathies and interests. The objects of the Association are charitable, educational and cultural, and to establish, own and administer institutions for the same.',
      ),
    },
    {
      clauseNumber: '4',
      title: 'Application of Income & Property',
      content: multi(
        'The income and property of the Association, whensoever derived, shall be applied solely towards the promotion of the objects of the Association, as set forth in the Memorandum of Association, and no portion thereof shall be paid or transferred directly or indirectly by way of dividend, bonus, or otherwise, however by way of profit, to the persons who are or at any time have been members of the Association, or to any of them or to any person claiming through any of them; provided that nothing herein contained shall prevent the gratuitous distribution among or sale at a discount, to subscribers of the funds of the Association, of any books or other publications whether published by the Association or otherwise, relating to all or any of its objects as above set forth nor the payment, in good faith, of remuneration to any officers or servants of the Association or any member thereof or other person in return for any services actually rendered to the Association.',
      ),
    },
    {
      clauseNumber: '5',
      title: 'Payment of Assets on Winding Up',
      content: multi(
        'If upon the winding up or dissolution of the Association there remains after the satisfaction of all its debts and liabilities any property whatsoever, the same shall not be paid to or distributed among the members of the Association but shall be given or transferred to some other institution or institutions having objects similar to the objects of the Association at a meeting before the time of dissolution and in default thereof by such judge of the High Court of Judicature at Delhi (India) as may have or acquire jurisdiction in the matter.',
      ),
    },
  ],
  articles: [
    // DEFINITIONS
    {
      articleNumber: '1',
      title: 'Definitions',
      section: 'definitions' as const,
      summary: 'Statutory definitions of Act, Anglo-Indian, Articles, Association, Branch, Head Office, Income, Member, Financial Year, and Family.',
      isRepealed: false,
      content: doc(
        p('In these Articles, unless there is something in the subject or context inconsistent therewith:'),
        boldP('(i) "Act" ', 'means the Societies Registration Act 1860, or any Statutory amendment, addition or any re-enactment thereof for the time being;'),
        boldP('(ii) "An Anglo-Indian" ', 'means a person: (a) whose mother-tongue is English; and (b) whose father or any of whose progenitors in the male line is or was of European descent; and (c) who is domiciled within the territory of India and is or was born within such territory of parents who are or were permanently resident therein or who is a naturalized Indian citizen, or who is a citizen of India as defined in Part II of the Constitution of India, or any amendment thereto and/or the Citizenship Act (No. LVII of 1955) or any amendment thereto.'),
        boldP('(iii) "Articles" ', 'means these Articles of Association as originally framed or as altered from time to time by Special Resolution;'),
        boldP('(iv) "Association" ', 'means The All-India Anglo-Indian Association, registered under the Societies Registration Act;'),
        boldP('(v) "Auditors" ', 'means the Auditors of the Association established by the Governing Body in accordance with these Articles;'),
        boldP('(vi) "Branch" ', 'means a Branch of the Association established by the Governing Body in accordance with these Articles;'),
        boldP('(vii) "Head Office" ', 'means the Registered Office for the time being of the Association;'),
        boldP('(viii) "Community" ', 'means the Anglo-Indian Community;'),
        boldP('(ix) "Governing Body" ', 'means the Governing Body of the Association constituted in accordance with these Articles;'),
        boldP('(x) "Income" ', 'means the gross monthly emoluments of the individual including salary, honorarium, profit from business, pension, interest from investments, rents received, etc. A retired employee who has received Provident Fund and other benefits will be deemed to have received the amount of pension he would have drawn, had he opted for the pension scheme: provided that the Governing Body may, in its discretion, in the special circumstances of any particular case, relax the rule in respect of an application submitted through the Branch concerned;'),
        boldP('(xi) "Member" ', 'means a person who is or becomes a member of the Association in accordance with these Articles and includes a Life Member;'),
        boldP('(xii) "Month" ', 'means Calendar Month;'),
        boldP('(xiii) "State/Union Territory" ', 'means the area comprised within the territories subject to a State/Union Territory Government or any administrative unit of Government;'),
        boldP('(xiv) "Seal" ', 'means the Common Seal for the time being of the Association;'),
        boldP('(xv) "Year" ', 'means Calendar Year;'),
        boldP('(xvi) "Register" ', 'means the Register of members wherever referred to in these Articles;'),
        boldP('(xvii) "Qualifying subscription" ', 'means the all-in rate of subscription as set out in Article 7;'),
        boldP('(xviii) "Financial Year" ', 'means 1 April to 31 March;'),
        boldP('(xix) "Family" (for elections only) ', 'means spouse, parents, children, siblings, spouses of children, and grandchildren.'),
        proviso('Words importing singular number only shall include the plural and vice versa. Words importing the masculine gender only shall include the feminine and vice versa.'),
      ),
    },
    // MEMBERSHIP
    {
      articleNumber: '2',
      title: 'Application for Membership',
      section: 'membership' as const,
      summary: 'Individual application in Appendix I to nearest Branch; Committee interview and majority approval.',
      isRepealed: false,
      relatedAppendices: ['I' as const],
      content: doc(
        p('Every individual who wishes to become a member must submit a separate application in the prescribed form (Appendix I) which shall be addressed to the Honorary Secretary of the nearest Branch of the Association in the State/Union Territory in which the applicant resides. The Honorary Secretary must place the application for consideration at the next Branch Committee meeting. The Branch Committee shall have the right to admit or reject the applicant. Prior to admitting a person for membership, the applicant’s eligibility will be studied thoroughly and the applicant may be called for a personal interview. The candidate’s membership application will have to be approved by a majority of members present and voting at the meeting of the Branch Committee.'),
        proviso('Provided that a member must be a member of the Branch closest to his residence.'),
        proviso('Provided that a member cannot transfer membership from one Branch to another Branch within the same City unless there is a change of address in the member’s place of residence.'),
      ),
    },
    {
      articleNumber: '3',
      title: 'Nearest Branch',
      section: 'membership' as const,
      isRepealed: false,
      content: multi(
        'Any doubt as to which is the nearest Branch shall be referred to the Governing Body for a decision.',
      ),
    },
    {
      articleNumber: '4',
      title: 'Head Office Membership',
      section: 'membership' as const,
      isRepealed: false,
      relatedAppendices: ['I' as const],
      content: doc(
        p('Any member of the Community residing in a place where no Branch of the Association exists may, notwithstanding anything contained in Article 2, be admitted as a member of the Head Office on application in the prescribed form (Appendix I) to the Honorary General Secretary. Such application shall be placed before the Governing Body which shall have the right to admit or reject the same:'),
        proviso('Provided that if the Governing Body considers it necessary, it may admit any member of the Community, where a Branch of the Association exists, as a member of the Head Office.'),
      ),
    },
    {
      articleNumber: '5',
      title: 'Eligibility for Membership',
      section: 'membership' as const,
      summary: 'Minimum age 15+; defines Junior Student Member (15–18), Senior Student Member (18–22), and Individual Member (22+).',
      isRepealed: false,
      content: doc(
        p('Only members of the Community as hereinbefore defined who are above the age of 15 years shall be eligible for membership.'),
        boldP('i) Junior Student Members (JSM): ', 'Members above 15 years and below the age of 18 years will be termed Junior Student Members (JSM). These members will not be entitled to vote or stand for election, or propose or second a candidate for election.'),
        boldP('ii) Senior Student Members (SSM): ', 'Members above 18 years and below the age of 22 years will be termed Senior Student Members (SSM). These members will be entitled to vote and stand for election only for the post of Committee Member, but will not be eligible to hold the offices of President / Vice President / Honorary Secretary / Honorary Treasurer / Additional Honorary Secretary / Additional Honorary Treasurer.'),
        boldP('iii) Individual Members (IM): ', 'All other members will be termed Individual Members (IM). These members shall be entitled to vote and be eligible to hold any office on the Branch Committee.'),
      ),
    },
    {
      articleNumber: '6',
      title: 'Information as to Acceptance or Rejection',
      section: 'membership' as const,
      isRepealed: false,
      content: doc(
        p('Applicants for membership shall be informed of their admission or rejection but in the case of rejection reasons shall not be given:'),
        proviso('Provided that no person shall be admitted to membership or have his membership continued when it comes to the notice of the Branch Committee that his name was struck off the register of any Branch under Article 13 (iii), until all outstanding subscriptions to the parent Branch have been met, unless otherwise decided by the Branch Committee after consultation with the parent Branch Committee.'),
        p('Approved applicants will have to pay the requisite subscription as per Article 7 within 30 days to confirm their membership.'),
      ),
    },
    {
      articleNumber: '7',
      title: 'Subscription and Categories of Membership',
      section: 'membership' as const,
      summary: 'Monthly subscription slabs (A–G), Life Membership (Rs 15,000), and Non Anglo-Indian SOAM / COAM / MOAM declarations.',
      isRepealed: false,
      relatedAppendices: ['II' as const, 'III' as const],
      content: doc(
        p('Each member of the Association, except Life Members, shall pay a subscription according to the all-in rates in rupees per month (see schedule below).'),
        proviso('Provided that Life Members shall subscribe to the Pin-C’s Fund for Members’ Welfare at the prescribed rates.'),
        proviso('Provided that the onus of paying the requisite subscription will always be on the member and this may be done by transferring the money to the Branch account, or by handing over the same to the Honorary Treasurer or the person/s officially authorised to collect the same, against a receipt mentioning the name of the member, date, amount of payment, and period for which the payment is being made.'),
        proviso('Provided that the onus of informing the Committee of a change in monthly income that will alter the Income Category into which the member falls, will always be on the member, and it is mandatory for the member to inform the Committee within 30 days of the change.'),
        p('The Governing Body may permit a Branch to charge an alternative rate of subscription for a particular member, in special circumstances. The Branch must make a written request to the Governing Body stating the reason, and seeking its approval.'),
        boldP('7.i) Life Membership: ', 'Subject to the approval of the Governing Body as detailed in Article 7 (ii) below, a member may commute all further monthly Basic Subscriptions by payment of a lump sum of Rs 15,000 but will otherwise be bound by the provisions of these Articles. Such a member shall be designated a Life Member. Such commutation shall not affect the provisions of Article 14.'),
        boldP('7.ii) Approval for Life Membership: ', 'A member may seek the approval of the Governing Body for Life Membership on the prescribed form (Appendix II) through and with the written recommendation of the Branch Committee. The Branch Committee should recommend only those members who have made a significant contribution for the growth and welfare of the Association. However, a sitting Governing Body member may apply directly to the Governing Body. Provided that: (a) he has been a member of the Association for a minimum period of 15 years, or is a sitting Governing Body Member; (b) he is above the age of 50 years.'),
        boldP('7.iii) Head Office Members: ', 'Notwithstanding anything contained in Articles 2 and 3, any member of the Community may be admitted as a Head Office member by the Governing Body if there is no Branch where he is residing: the qualifying subscriptions of Head Office members shall be payable monthly in advance, or for such longer periods as they desire, directly to the Head Office.'),
        boldP('7.iv) Branch Recommendation: ', 'A Branch shall not unreasonably withhold recommending a written application for Life Membership without assigning a valid reason, acceptable to the Governing Body. The decision of the Governing Body will be final and binding.'),
        boldP('7.v) Non Anglo-Indian Spouse / Child / Mother (SOAM / COAM / MOAM): ', 'A member may fill in the Declaration Form for a spouse / child / mother who is not an Anglo-Indian (as defined in Article 366 of the Constitution of India and Article 1(ii) of the Memorandum of Association), in the prescribed form (Appendix III). Such persons can participate in all social and recreational activities and events, but shall not have the rights of a member and shall not have any voting rights nor be eligible for election to any office nor will be entitled to participate in the proceedings of any meetings.'),
        p('The concerned member shall make a contribution to the Branch on behalf of the SOAM / COAM / MOAM, which shall be decided by the Branch Committee, and will be retained solely by the Branch and no part of the contribution should be remitted to Head Office. The receipt for such contribution will be issued in the name of the concerned member.'),
        p('A separate Roll of SOAM / COAM / MOAM shall be maintained by the Branch – the SOAM / COAM / MOAM names must not be included in the Branch Rolls.'),
        boldP('7.vi) ', '(Deleted)'),
      ),
      structuredTable: {
        caption: 'All-in Monthly Subscription Rates (Article 7)',
        headers: [
          { label: 'Income Category' },
          { label: 'Income per Month' },
          { label: 'Basic Subscriptions (Rs)' },
          { label: "P-in-C's Fund for Members' Welfare (Rs)" },
          { label: 'Total (Rs)' },
        ],
        rows: [
          { cells: [{ value: 'A' }, { value: 'Up to Rs. 3,000' }, { value: '6' }, { value: '14' }, { value: '20' }] },
          { cells: [{ value: 'B' }, { value: 'Rs. 3,001 to Rs. 9,000' }, { value: '20' }, { value: '15' }, { value: '35' }] },
          { cells: [{ value: 'C' }, { value: 'Rs. 9,001 to Rs. 15,000' }, { value: '30' }, { value: '18' }, { value: '48' }] },
          { cells: [{ value: 'D' }, { value: 'Rs. 15,001 to Rs. 30,000' }, { value: '40' }, { value: '18' }, { value: '58' }] },
          { cells: [{ value: 'E' }, { value: 'Rs. 30,001 to Rs. 60,000' }, { value: '60' }, { value: '20' }, { value: '80' }] },
          { cells: [{ value: 'F' }, { value: 'Rs. 60,001 to Rs. 100,000' }, { value: '70' }, { value: '30' }, { value: '100' }] },
          { cells: [{ value: 'G' }, { value: 'Rs. 100,001 and above' }, { value: '160' }, { value: '40' }, { value: '200' }] },
        ],
      },
    },
    {
      articleNumber: '7(A)',
      title: "President-in-Chief's Fund for Members' Welfare",
      section: 'membership' as const,
      isRepealed: false,
      content: multi(
        'The President-in-Chief’s Fund for Members’ Welfare will be used at the discretion of the President-in-Chief for the welfare of members and for implementing the objects of the Association.',
      ),
    },
    {
      articleNumber: '7(B)',
      title: 'General Fund and Capital Fund',
      section: 'membership' as const,
      isRepealed: false,
      content: multi(
        'Contributions received by the Head Office under Article 7 by way of Basic Subscriptions and voluntary contributions received specifically for the General Fund will constitute the General Fund, which will be utilised to meet current expenditure and expenditure related to implementing the objects of the Association. Contributions other than those to the General Fund and to the President-in-Chief’s Fund for Members’ Welfare will be credited to the corpus of the Association, namely, the Capital Fund, which will be invested appropriately and only the earnings thereon will be used for the implementation of the objects of the Association, including current expenditure.',
      ),
    },
    {
      articleNumber: '8',
      title: 'Payment of Subscriptions',
      section: 'membership' as const,
      isRepealed: false,
      content: multi(
        'Subscriptions shall be payable in advance either monthly or for longer periods either to the Branch or to the Head Office, as the case may be, provided that if the subscriptions are paid monthly the subscriptions shall be payable by the end of the month.',
      ),
    },
    {
      articleNumber: '9',
      title: 'Register of Members (Branch Rolls)',
      section: 'membership' as const,
      isRepealed: false,
      content: multi(
        'A register of all members of the Association shall be maintained by the Head Office. Each Branch shall also maintain a register of its members to be called "The Branch Roll". The name, address, occupation, if any, date of joining and rate of subscription of every person admitted as a member shall be entered in the Branch Roll, which Roll shall constitute the official recognition of membership. The date on which any person ceases to be a member and the reason thereof shall similarly be entered in the Branch Roll.',
      ),
    },
    {
      articleNumber: '10',
      title: 'Forwarding of Branch Rolls to Head Office',
      section: 'membership' as const,
      summary: 'Annual membership & subscription return as of 31 March must reach Head Office before 30 April.',
      isRepealed: false,
      content: multi(
        'A complete list of members with their names and addresses and occupations, if any, the date of joining and the amount of qualifying subscription paid in each case made up to the 31st day of March in each year shall be forwarded by all Branches to the Head Office before the 30th day of April following. The list shall also include the names of all persons who have ceased to be members since the last Return.',
      ),
    },
    {
      articleNumber: '11',
      title: 'Transfer of Members',
      section: 'membership' as const,
      isRepealed: false,
      content: multi(
        'A member who leaves the jurisdiction of a Branch shall immediately inform the Honorary Secretary of the Branch to which he belongs and the Honorary Secretary of the Branch concerned shall take immediate steps to have the member transferred to the Branch nearest to the place of the changed address and also inform the Head Office. The respective registers shall be corrected accordingly.',
      ),
    },
    {
      articleNumber: '12',
      title: 'Absent Members',
      section: 'membership' as const,
      isRepealed: false,
      content: multi(
        'Any member leaving India for residence abroad may upon giving notice to his Honorary Secretary or the Honorary General Secretary and upon paying all dues up to the time of his departure, be exempted from payment of subscriptions for a period not exceeding six months. Such a member shall not be entitled to accept office or to vote or to appoint proxies.',
      ),
    },
    {
      articleNumber: '13',
      title: 'Ceasing of Membership',
      section: 'membership' as const,
      summary: 'Membership ceases on death, resignation, 6 months arrears, expulsion (Art. 14), or joining an adverse organisation.',
      isRepealed: false,
      content: doc(
        p('A member shall cease to be a member of the Association:'),
        bulletList([
          '(i) upon the death of such member;',
          '(ii) if by a letter addressed to the Honorary General Secretary or Honorary Secretary, as the case may be, he resigns membership after payment of any subscription or instalment thereof that may be due and his resignation is accepted;',
          "(iii) when his dues to the Association are equivalent to six months' subscription;",
          '(iv) On expulsion from the Association under article 14;',
          '(v) On joining any other Anglo-Indian organisation or continuing to be a member of any Anglo-Indian organisation which the Governing Body decides is not in the interest of the Association.',
        ]),
        p('A member whose name has been removed from the register shall ipso facto cease to be a member, but he shall nevertheless be liable for payment of all outstanding amounts.'),
      ),
    },
    {
      articleNumber: '14',
      title: 'Removal of Members (including Life Member)',
      section: 'membership' as const,
      isRepealed: false,
      content: doc(
        boldP('14.(a) ', 'A member (which term includes a Life Member), shall have his name removed from the Register: (i) when so decided by a vote of the majority of the members present in person or by proxy at a meeting of the Governing Body; the Governing Body may suspend from membership a member pending its decision; (ii) when so decided by a vote of the majority of the members present in person or by proxy at a General Meeting of the Association.'),
        boldP('14.(b) ', 'Notwithstanding anything contained anywhere in this Article, any member who has been suspended from membership under any of the provisions of Article 14(a) shall cease to enjoy the privileges or exercise the rights of membership during the period of his suspension and shall not be eligible to hold any office in the Association. Such member shall, however, during the period of his suspension remain liable to pay his subscriptions due under Article 7 to the authority to whom they are normally paid:'),
        proviso('Provided that a Branch Committee by a vote of the majority of total membership of the Committee who are present may suspend from membership and recommend action to be taken by the Governing Body under clause (i):'),
        proviso('Provided that any member, whose name has been removed in pursuance of clause (i), shall have a right of appeal to the General Body. The decision of the General Body shall be final.'),
        proviso('And provided that no member, who has been removed, shall be re-admitted except by the authority that has finally removed him.'),
      ),
    },
    // GENERAL MEETINGS OF THE ALL-INDIA BODY
    {
      articleNumber: '15',
      title: 'General Meetings',
      section: 'general_meetings' as const,
      summary: 'Annual General Meeting held between September and November (not later than 30 November).',
      isRepealed: false,
      content: multi(
        'The Association shall, in each year, hold a General Meeting as its Annual General Meeting, in addition to any other Meetings in that year. All General Meetings, other than Annual General Meetings, shall be called Extraordinary General Meetings. The Annual General Meeting of the Association shall ordinarily be held between September and November, but not later than 30 November, each year.',
      ),
    },
    {
      articleNumber: '16',
      title: 'Venue of General Meetings',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi('Every General Meeting shall be held at such place and on such date or dates and at such hour as the Governing Body may determine.'),
    },
    {
      articleNumber: '17',
      title: 'Extraordinary General Meetings',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        "The President-in-Chief or the Governing Body may, whenever they think fit, call an Extraordinary General Meeting and the Honorary General Secretary shall do so upon a requisition in writing of not less than 500 members from at least ten Branches of the Association. Any requisition so made by members shall state the object or objects of the meeting proposed to be called and must be signed by the requisitionists and be deposited at the Association's Administrative Office, provided that such requisition may consist of several copies of the same form/document, each signed by one or more of the requisitionists.",
      ),
    },
    {
      articleNumber: '18',
      title: 'Calling of Extraordinary General Meetings',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'Upon receipt of such requisition, the Governing Body shall forthwith call an Extraordinary General Meeting, and if it does not proceed within twenty-one days from the date of the requisition being deposited in the Administrative Office, to cause a meeting to be called on a day not later than six weeks from the date of the deposit of the requisition, the requisitionists, or a majority of them, may themselves call the meeting, but any meetings so called shall be held within three months from the date of delivery of the requisition aforesaid.',
      ),
    },
    {
      articleNumber: '19',
      title: 'Manner in which Extraordinary General Meetings are to be called',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'Any meeting called under the foregoing Articles by requisitionists shall be called in the same manner as that in which general meetings are to be called by the Governing Body.',
      ),
    },
    {
      articleNumber: '20',
      title: 'Notice for General Meetings',
      section: 'general_meetings' as const,
      summary: "14 days' notice for General Meetings; 6 weeks' notice for Special Resolutions.",
      isRepealed: false,
      content: multi(
        "Fourteen days' notice at the least (exclusive of the day on which the notice is served or deemed to be served, but inclusive of the day for which notice is given) of a General Meeting specifying the place, the day and the hour of the meeting and, in the case of special business, the general nature of that business, and six weeks' notice of a General Meeting at which it is intended to propose a Special Resolution shall be given to members in the manner prescribed for the giving of notice in the Articles hereinafter mentioned.",
      ),
    },
    {
      articleNumber: '21',
      title: 'What is Special and Ordinary Business',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: doc(
        p('All business shall be deemed special that is transacted at an Extraordinary General Meeting and all that is transacted at an Ordinary Meeting shall be ordinary business except resolutions seeking to rescind, abrogate, vary, modify or otherwise amend the Articles of Association:'),
        proviso('Provided that in the case of special resolutions to rescind, abrogate, vary, modify or otherwise amend the Articles of Association, notice of such resolution shall be given only on behalf of the Governing Body or a Branch. A copy of such resolutions shall be sent by the Head Office to each Honorary Secretary ordinarily a week before the Annual General Meeting of the Association. No individual or association of individuals may give a notice of resolution/s, including special resolutions, in their individual capacity or capacities. Only resolutions, including special resolutions, duly approved by the Governing Body or by a simple majority at a Branch Annual General Meeting or Extraordinary General Meeting and forwarded by the Branch Committee will be eligible for inclusion in the agenda of the General Body meeting.'),
      ),
    },
    {
      articleNumber: '22',
      title: 'Notice of Special Business',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'No special business shall be transacted at a General Meeting unless notice of the intention to move such business shall have been given not less than twenty-eight days before the General Meeting at which it is to be moved, exclusive of the day on which the notice is served and the day of the Meeting.',
      ),
    },
    {
      articleNumber: '23',
      title: 'Notice of Annual or Extraordinary General Meetings',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'Every notice of an Annual or Extraordinary General Meeting shall be signed by the Honorary General Secretary, or by such officer the Governing Body may appoint except in the case of a Meeting convened by members in accordance with these Articles, in which case the notice may be signed by the members convening the same.',
      ),
    },
    {
      articleNumber: '24',
      title: 'Omission to give Notice',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'The accidental omission to give any such notice as aforesaid to any of the members, or the non-receipt thereof, shall not invalidate any resolution passed at the meeting.',
      ),
    },
    {
      articleNumber: '25',
      title: 'Quorum for General Meetings',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'One hundred and fifty members present in person at the commencement of the meeting shall be a quorum for a General Meeting of The All-India Anglo-Indian Association.',
      ),
    },
    {
      articleNumber: '26',
      title: 'Quorum at Commencement of General Meetings',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'No business shall be transacted at any General Meeting unless the requisite quorum shall be present at the commencement of business.',
      ),
    },
    {
      articleNumber: '27',
      title: 'Lack of Quorum',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'If within half an hour from the time appointed for the meeting, a quorum is not present, the meeting, if convened upon the requisition of members, shall be dissolved; in any other case, it shall stand adjourned with the consent of the majority of the members present to a later hour on the same day and at the same place as has been specified in the notice of the meeting or to a subsequent date not later than thirty days, and at such adjourned meeting, the business on the Agenda of the original General Meeting shall be transacted with the members present forming the quorum.',
      ),
    },
    {
      articleNumber: '28',
      title: 'Chairman of General Meetings',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'The President-in-Chief of the Association shall, when present, preside at all General Meetings of the Association. In the absence of the President-in-Chief, one of the Vice-Presidents shall, if present, preside. In the absence of the President-in-Chief and Vice-Presidents within fifteen minutes after the time appointed for the holding of the meeting, or if all of them are unwilling to act, the members of the Governing Body present shall elect one of their number to be Chairman of the meeting, or if no member of the Governing Body is present or is willing to take the Chair, the members present shall choose one of their number to be Chairman.',
      ),
    },
    {
      articleNumber: '29',
      title: 'Discussion of Business whilst Chair is Vacant',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi('No business shall be discussed at any General Meeting, except the election of a Chairman, whilst the Chair is vacant.'),
    },
    {
      articleNumber: '30',
      title: 'Adjournment of Meetings by Chairman',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'The Chairman, with the consent of the majority of the members present may, and shall if so directed by the majority of the members present, adjourn any meeting from time to time and from place to place, but no business shall be transacted at any adjourned meeting other than the business left unfinished at the meeting from which the adjournment took place. It shall not be necessary to give notice of the adjourned meeting unless the meeting is adjourned for more than ten days.',
      ),
    },
    {
      articleNumber: '31',
      title: 'How Resolutions are Carried',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'At any General Meeting a Resolution put to vote at the meeting shall be decided on a show of hands or by secret ballot, unless a poll is (before or on the declaration of the result of the show of hands or by secret ballot) demanded by at least sixty members having the right to vote (present in person), and unless a poll is so demanded, a declaration by the Chairman that a Resolution, has on a show of hands or by secret ballot, been carried, or carried unanimously or by a particular majority, or lost, and an entry to that effect in the book of the proceedings of the Association shall be conclusive evidence of the fact without proof of the number or proportion of the votes received in favour of, or against, the Resolution.',
      ),
    },
    {
      articleNumber: '32',
      title: 'Votes in Person or By Proxy',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi('On a show of hands or by secret ballot and upon a poll every member present in person or by proxy and entitled to vote shall have one vote.'),
    },
    {
      articleNumber: '33',
      title: "Chairman's Casting Vote",
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi('In the case of an equality of votes, the Chairman shall, both on a show of hands or by secret ballot at a poll (if any) have a casting vote, in addition to the vote to which he is entitled as a member.'),
    },
    {
      articleNumber: '34',
      title: 'Who is Entitled to Vote or Appoint Proxies',
      section: 'general_meetings' as const,
      summary: 'Members of 3+ months standing, aged 18+, with subscriptions paid up-to-date at least 8 days before the meeting.',
      isRepealed: false,
      content: multi(
        "Only members of three months’ standing and upwards, aged 18 years and above, whose subscriptions have been paid up-to-date at least eight days before the meeting (exclusive of the day on which the notice is served or deemed to be served, but inclusive of the day for which notice is given), shall be entitled to vote or appoint proxies and for the purpose of this Article, the term 'up-to-date' shall be interpreted to mean that the all-in rate of subscription due under Article 7, including arrears, if any, shall have been paid up to the end of the previous month but one in which the General Meeting is to be held and members will not be warned of their arrears previously. Only members whose subscriptions have been paid up in full, at least eight days before the meeting (exclusive of the day on which the notice is served or deemed to be served, but inclusive of the day for which notice is given), shall be eligible to vote, stand for election or propose/second a candidate for election.",
      ),
    },
    {
      articleNumber: '35',
      title: 'When Poll Demanded',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'If a poll is duly demanded, it shall be taken in such manner as the Chairman directs, and the result of the poll shall be deemed to be a resolution of the meeting at which the poll was demanded. The demand for a poll may be withdrawn at any time by the person or persons who made the demand.',
      ),
    },
    {
      articleNumber: '36',
      title: 'When Poll to be Taken',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'A poll demanded on the election of a Chairman or on a question of adjournment shall be taken forthwith. A poll demanded on any other question shall be taken at such time on the same day as the Chairman of the Meeting directs.',
      ),
    },
    {
      articleNumber: '37',
      title: 'Appointment of Another Member as Proxy',
      section: 'general_meetings' as const,
      summary: 'Proxy voting at Branch/All-India AGMs permitted only for illness (medical certificate), out of station (affidavit), or on duty (employer certificate).',
      isRepealed: false,
      content: doc(
        p('Any member entitled to attend and vote at a General Meeting of the Association shall be entitled to appoint another member who is also entitled to attend and vote, as his proxy:'),
        proviso('Provided that in the case of a Branch General Meeting the entitlement to vote by proxy shall be available to a member who provides evidence to the person or persons nominated by the Branch Committee of his inability to attend the Branch meeting:'),
        bulletList([
          '(i) because he is ill, supported by a certificate by a registered medical practitioner;',
          '(ii) that he will be out of station, to be supported by an affidavit;',
          '(iii) that he is on duty, supported by a certificate from his immediate superior.',
        ]),
        proviso("Provided further that in the case of the Annual General Meetings of the Association the same conditions shall apply with regard to members of the Branch where the Association's Annual General Meeting is to be held."),
      ),
    },
    {
      articleNumber: '38',
      title: 'Notice Statement on Proxy Entitlement',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'In every notice calling a General Meeting of the Association there shall appear with reasonable prominence a statement that a member entitled to attend and vote is entitled to appoint a proxy to attend and vote instead of himself.',
      ),
    },
    {
      articleNumber: '39',
      title: 'Proxy Form',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: doc(
        p('Every instrument of proxy shall, as nearly as circumstances will admit, be to the effect following:'),
        boldP('THE ALL-INDIA ANGLO-INDIAN ASSOCIATION', ''),
        p('I, ................................................, a member of the ........................................ Branch of The All-India Anglo-Indian Association, hereby appoint ................................................, or failing him, ................................................ as my proxy to vote for me and on my behalf at the Annual or Extraordinary General Meeting of the Branch / Association to be held on ................................. 20..... and at any adjournment thereof, or poll consequent thereon.'),
        p('I solemnly declare that I shall be unable to attend the Annual General Meeting as I am ill/will be on duty/will be out of station.'),
        p('As witness my hand this ............................. day of 20.......... Signature'),
        p('Certified that the executor of the above proxy is a member of the ........................................ Branch of The All-India Anglo-Indian Association and is entitled to vote. Signature(s) (Nominee/Nominees of Branch Committee)'),
      ),
    },
    {
      articleNumber: '40',
      title: 'Deposit of Proxies',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'The instrument appointing a proxy shall be deposited at the Administrative Office of the Association or at any such place as decided from time to time by the Governing Body, not less than seventy-two hours before the time for holding the meeting at which the person named in the instrument proposes to vote and in default the instrument shall not be treated as valid.',
      ),
    },
    {
      articleNumber: '41',
      title: 'Validity of Proxy',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'A vote given in accordance with the terms of the instrument of proxy shall be valid notwithstanding the previous death of the appointer or revocation of the proxy in respect of which the vote is given, provided no intimation in writing of the death or revocation shall have been received before the meeting.',
      ),
    },
    {
      articleNumber: '42',
      title: 'Revocation of Proxy',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        'A member present in person at any General Meeting may himself vote even if he has previously appointed another as his proxy and has not revoked the same: in such event the instrument of proxy shall stand automatically revoked.',
      ),
    },
    {
      articleNumber: '43',
      title: 'Proxy Invalid After One Month',
      section: 'general_meetings' as const,
      isRepealed: false,
      content: multi(
        "No instrument of proxy shall be valid after the expiration of one month from the date of its execution or if the date of its execution precedes the date of the first notice of the General Meeting at which it is intended to be used; provided that if more than one month's notice is given of a General Meeting a proxy executed on or after the date of the notice shall be valid for that meeting even if the period exceeds one month; and provided further that if a proxy is valid on the date for which the General Meeting is called, it shall be automatically valid for any adjournment thereof.",
      ),
    },
    // THE GOVERNING BODY
    {
      articleNumber: '44',
      title: 'Composition of Governing Body',
      section: 'governing_body' as const,
      summary: 'President-in-Chief (3-year term, ages 35–75), 6 elected State/UT members (ages 30–75), up to 3 nominated, and under-represented State/UT co-option.',
      isRepealed: false,
      content: doc(
        p('The Governing Body shall consist of:'),
        boldP('(i) President-in-Chief: ', 'The President-in-Chief who shall be elected by the members of the Association at an Annual General Meeting and shall hold office for three years and until his re-election or the election of a successor: Provided that no resolution of no-confidence against the President-in-Chief shall be moved unless notice has been given by the Committees of at least half of the total number of Branches of the Association as on the day of the notice of the Annual General Meeting. Provided that he has attained the age of 35 years. Provided that he has not attained the age of 72 years before or on the date of election to the post. In other words, the elected President-in-Chief should not be in office beyond the age of 75 years. Provided that he does not receive any financial assistance from the Association.'),
        boldP('(ii) Election Officers: ', 'Provided that the Governing Body will nominate a Chief Returning Officer and two Officers to oversee and conduct the election of the President-in-Chief, none of whom may be a candidate for the post. Provided that, once elected, the President-in-Chief will serve as Chief Election Officer for the election of the Governing Body Members. He may nominate two Officers to assist him conduct the elections.'),
        boldP('(iii) Six Elected Members: ', 'Six members, each from a different State/Union Territory, shall be elected to the Governing Body by the members of the Association at the Annual General Meeting and shall hold office until the election at the next Annual General Meeting. Provided that he has attained at least the age of 30 years. Provided that he has not attained the age of 74 years before or on the date of election to the post. In other words, the elected Governing Body Members should not be in office beyond the age of 75 years.'),
        boldP('(iv) State Limit: ', 'Provided that a maximum of one member shall be elected from one State/Union Territory.'),
        boldP('(v) Nominated Members: ', 'Not more than three members of the Association shall be nominated by the President-in-Chief at the AGM or at a later date and such nominated members shall hold office until the next AGM. These members nominated by the President-in-Chief shall have the same powers and duties as the members elected under Article 44 (iii) of the Articles of Association. Provided that he has attained at least the age of 30 years. Provided that not more than one member from a particular Branch or a particular State/Union Territory shall be nominated by the President-in-Chief.'),
        boldP('(vi) Under-represented State/UT: ', 'The President-in-Chief, the elected Governing Body Members, and the Governing Body Members nominated by the President-in-Chief shall, at their first Governing Body meeting after the Annual General Meeting, nominate a representative from a State/Union Territory if, in their opinion, that State/Union Territory is not adequately represented.'),
      ),
    },
    {
      articleNumber: '45',
      title: 'Eligibility for Election/Appointment to the Governing Body',
      section: 'governing_body' as const,
      isRepealed: false,
      content: doc(
        p('Only a member who is entitled to vote at a General meeting under Article 34 shall be eligible for election/appointment to the Governing Body, provided:'),
        bulletList([
          '(i) he has not been found to be of unsound mind by a Court of competent jurisdiction; or',
          '(ii) he has not been adjudged insolvent; or',
          '(iii) he does not show disloyalty to the Constitution of India; or',
          '(iv) he has not been punished with imprisonment for an offence of moral turpitude.',
        ]),
      ),
    },
    {
      articleNumber: '46',
      title: "President-in-Chief's Residence",
      section: 'governing_body' as const,
      isRepealed: false,
      content: multi('The President-in-Chief, on election, shall ordinarily take up residence at the place where the Registered / Administrative Office of the Association is situated.'),
    },
    {
      articleNumber: '47',
      title: 'Appointment of Vice-Presidents',
      section: 'governing_body' as const,
      isRepealed: false,
      content: multi('The Governing Body at its first meeting after the Annual General Meeting shall elect from its members not more than four Vice-Presidents, each from a different State/Union Territory.'),
    },
    {
      articleNumber: '48',
      title: 'Appointment of Office Bearers & Executive Committee',
      section: 'governing_body' as const,
      isRepealed: false,
      content: doc(
        boldP('48 (i) ', 'The Governing Body, at its first meeting, shall elect from among its numbers, persons to the offices of Honorary General Secretary and Honorary Treasurer. If it deems it necessary, it may elect persons to the offices of Additional Honorary General Secretary and Additional Honorary Treasurer.'),
        boldP('48 (ii) ', 'The President-in-Chief, Honorary General Secretary, Honorary Treasurer, Additional Honorary General Secretary, Additional Honorary Treasurer and the four Vice Presidents will comprise the Executive Committee. The Executive Committee shall dispose of ordinary and emergent business, on behalf of the Governing Body.'),
        proviso('Provided that the President-in-Chief, Vice Presidents, Honorary General Secretary, Honorary Treasurer, Additional Honorary General Secretary and Additional Honorary Treasurer shall not also serve on a Branch Committee.'),
      ),
    },
    {
      articleNumber: '49',
      title: 'Filling a Casual Vacancy on the Governing Body',
      section: 'governing_body' as const,
      isRepealed: false,
      content: doc(
        p('Any position under clauses (iii) and (vi) of Article 44 not filled at the Annual General Meeting, and any casual vacancy occurring among such members, may be filled by the members of the Governing Body.'),
        p('Any casual vacancy occurring in the office of the President-in-Chief may be filled by the Governing Body at a meeting specially convened for this specific purpose within seven days of the vacancy occurring, and with a minimum of 72 hours’ notice sent to all Governing Body Members by the Honorary General Secretary or the Additional Honorary General Secretary; and such person shall hold office as Interim President-in-Chief until the election at the next Annual General Meeting of the Association, which must be held not later than 31 October.'),
        proviso('Provided that the Governing Body under the Interim President-in-Chief shall not take any decisions regarding investments, the sale and purchase of property or any matter that could have a long-term impact of a permanent nature on the Association; nor be able to make any changes to the Memorandum and Articles of Association.'),
      ),
    },
    {
      articleNumber: '50',
      title: 'Functioning of Governing Body',
      section: 'governing_body' as const,
      isRepealed: false,
      content: multi(
        'The continuing members of the Governing Body may act notwithstanding any vacancy in their body, but, if and so long as their number is reduced below the quorum fixed by these Articles for a meeting of the Governing Body, the continuing members of the Governing Body may act only for the purpose of increasing their number to that fixed for a quorum for summoning a General Meeting of the Association. After a vacancy or vacancies have been filled to form a quorum, the Governing Body may function in the normal way.',
      ),
    },
    {
      articleNumber: '51',
      title: 'Ceasing of Membership of Governing Body',
      section: 'governing_body' as const,
      isRepealed: false,
      content: doc(
        p('Any member of the Governing Body shall cease to be a member thereof if:'),
        bulletList([
          '(a) he retires from office upon giving notice in writing to the Honorary General Secretary, which shall take effect from the date of its acceptance by the Governing Body;',
          '(b) he ceases to be a member of the Association;',
          '(c) being a member elected under clause (iii) of Article 44 he absents himself from three consecutive meetings of the Governing Body without leave of absence from the Governing Body;',
          '(d) his subscriptions are in arrears for more than three months;',
          '(e) by resolution of a General Meeting of the Association he is removed from the Governing Body before the expiry of his period of office;',
          '(f) he is found to be of unsound mind by a court of competent jurisdiction;',
          '(g) he is adjudged insolvent;',
          '(h) his spouse, children or grandchildren receive financial assistance from the Association;',
          '(i) he is punished with imprisonment for an offence involving moral turpitude.',
        ]),
      ),
    },
    {
      articleNumber: '52',
      title: "Eight Days' Notice for Election",
      section: 'governing_body' as const,
      isRepealed: false,
      content: multi(
        'No person shall be eligible for election to the office of a member of the Governing Body at any Annual General Meeting unless he has, at least eight clear days before the meeting (exclusive of the day on which the notice is served or deemed to be served, but inclusive of the day for which notice is given), delivered at the Administrative office of the Association or sent to the official email ID, a scanned notice in writing duly signed signifying his candidature for the office which is duly proposed and seconded by members of the Association.',
      ),
    },
    // MEETINGS OF THE GOVERNING BODY
    {
      articleNumber: '53',
      title: 'Meetings of Governing Body and Executive Committee',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: doc(
        boldP('53. i) ', 'Ordinarily, the Governing Body shall meet twice a year, once on the conclusion of the AGM and once between the months of April and August of the following year.'),
        boldP('53. ii) ', 'In addition, the Executive Committee of the Governing Body shall ordinarily meet twice a year for the disposal of ordinary and emergent business, on behalf of the Governing Body.'),
      ),
    },
    {
      articleNumber: '54',
      title: 'Governing Body Approval by Circular Resolution',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'The President-in-Chief, for any urgent and important matters, except while convening a meeting, may seek the approval of the Governing Body by a Circular Resolution, from time to time, the approval of which can be given through electronic communication.',
      ),
    },
    {
      articleNumber: '55',
      title: 'Governing Body and Executive Committee Meetings Expenses',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'The Head Office shall make all arrangements and bear expenses related to travel and accommodation of the Governing Body Members for Governing Body and Executive Committee meetings, excluding those expenses that are borne by the States / Union Territories as in the case of serving MLAs or MPs who may be on the Governing Body.',
      ),
    },
    {
      articleNumber: '56',
      title: 'Quorum for Meetings',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'The quorum for the meetings of the Governing Body shall be one-third of the total strength of the Governing Body, or any fraction contained in that one-third being rounded off as one, and the quorum for the Executive Committee shall be one-third of the total strength of the Committee, or any fraction contained in that one-third being rounded off as one.',
      ),
    },
    {
      articleNumber: '57',
      title: 'Summoning of Governing Body Meetings',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'The President-in-Chief may at any time summon a meeting of the Governing Body or the Executive Committee by giving a minimum of 48 hours’ notice via electronic communication.',
      ),
    },
    {
      articleNumber: '58',
      title: 'Notice for Governing Body and Executive Committee Meetings',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        "Ordinarily, seven days' notice for an Executive Committee meeting or a Governing Body meeting shall be given by post or via electronic communication, specifying the place, date and hour of the meeting and the nature of the business to be transacted.",
      ),
    },
    {
      articleNumber: '59',
      title: 'Chairman of Meetings',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'In case the President-in-Chief is unable to attend a Governing Body/Executive Committee meeting, he may postpone the meeting or nominate one of the Executive Committee members to chair the meeting.',
      ),
    },
    {
      articleNumber: '60',
      title: 'Exercising of Powers',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'A meeting of the Governing Body for the time being at which a quorum is present, shall be competent to exercise all or any of the authorities, powers and discretion by or under the Articles of Association for the time being vested in or exercisable by the Governing Body generally.',
      ),
    },
    {
      articleNumber: '61',
      title: 'Delegation of Power by Member',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'A member of the Governing Body who is unable to be present in person at a meeting of the General Body may delegate his power in writing to another member of the Governing Body, in such manner or with such reservation as he may determine.',
      ),
    },
    {
      articleNumber: '62',
      title: 'Delegation of Powers by Governing Body',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'The Governing Body may delegate any of its powers to or appoint for any special purpose sub-Committees consisting of its own body or such members of the Association as it thinks fit. Any Sub-Committee so formed shall conform to any regulations that may from time to time be imposed upon it by the Governing Body.',
      ),
    },
    {
      articleNumber: '63',
      title: 'Validity of Acts Done by Governing Body',
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'All acts done by any meeting of the Governing Body, or of any Sub-Committee appointed under Article 62, or by any person acting as a member of the Governing Body, shall notwithstanding that there was some defect in the appointment of any member of the Governing Body or person acting as aforesaid, or that they or any of them were disqualified, be as valid as if every person had been duly appointed and was qualified to be a member of the Governing Body or the Sub-Committee.',
      ),
    },
    {
      articleNumber: '64',
      title: "Chairman's Casting Vote",
      section: 'governing_body_meetings' as const,
      isRepealed: false,
      content: multi(
        'Questions arising at any meeting of the Governing Body and/or Executive Committee shall be decided by a majority and in the case of an equality of votes the Chairman shall have a casting vote in addition to the vote to which he is entitled as a member of the Governing Body and/or Executive Committee.',
      ),
    },
    // POWERS OF THE GOVERNING BODY
    {
      articleNumber: '65',
      title: 'Powers of Governing Body',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: doc(
        p('The Governing Body, or the Executive Committee acting on its behalf, under the direction of the President-in-Chief shall be responsible for the administration, direction and management of the affairs of the Association, matters of policy and all matters of the Association and general concern, and may exercise all such powers of the Association as are not, by these Articles, required to be exercised by the Association in General Meeting, subject nevertheless to any regulation of these Articles, to the provisions of the said Act, and to such regulations being not inconsistent with the aforesaid regulations or provisions as may be prescribed by the Association in General Meeting: but no regulation made by the Association in General Meeting shall invalidate any prior act of the Governing Body which would have been valid if that regulation had not been made:'),
        proviso('Provided always that the Governing Body shall be bound to carry out the directions of the Association in General Meetings.'),
      ),
    },
    {
      articleNumber: '66',
      title: 'Matters of General Administration',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: doc(
        p('Matters of General Administration shall include the following:'),
        bulletList([
          '(i) To purchase, borrow, take on lease for exchange, hire or otherwise acquire, for and on behalf of the Association, properties movable and immovable and rights or privileges as they may think fit;',
          '(ii) To sell, exchange, lease, mortgage, dispose of, run to account, loan, or otherwise deal with all or any part of the properties and rights of the Association as they may think necessary or convenient: Provided that in the case of properties acquired by a Branch, the consent of such Branch shall be obtained.',
          '(iii) To take all necessary steps to promote the formation of Branches, to facilitate the administration of the affairs of the Association, and generally to extend the membership of the Association in India, or elsewhere;',
          '(iv) To appoint staff as per the requirement of the Association as they may from time to time think fit, and to fix their salaries or emoluments (if any) and to suspend, remove or dismiss any of them as occasions may arise;',
          '(v) To appoint any person or persons (whether incorporated or not) to accept and hold in trust for the Association any property belonging to the Association or in which it is interested or for any other purpose, and to execute and do all such deeds, documents and things as may be requisite in relation to any such trust, and to provide for the remuneration (if any) of such Trustee or Trustees;',
          '(vi) To institute, conduct, compound or abandon any legal proceedings by or against the Association or its officers or otherwise concerning the affairs of the Association and also to compound and allow time for payment of satisfaction of any debts due and of any claims or demands by or against the Association;',
          '(vii) To refer any claims or demands by or against the Association to arbitration and observe and perform the awards;',
          '(viii) To call for, inspect or cause an inspection to be made of the books of accounts and any other records of the Branches at any time at any place the Governing Body may so direct.',
          '(ix) To appoint any person or company to be the Attorneys or agents of the Association with such powers (including the power to sub-delegate) and upon such terms as may be thought fit;',
          '(x) To deal with the reserve and special funds for the time being in the hands of the Governing Body of the Association in such manner as they shall from time to time think fit, and in particular to resort to the same for any of the current debts or liabilities of the Association, if and whenever the income or revenue of the Association be found insufficient to meet the same;',
          '(xi) To enter into all negotiations and contracts and rescind and vary all such contracts, and execute and do all such acts, deeds and things in the name and on behalf of the Association as they may consider expedient for or in relation to, any of the matters aforesaid or otherwise for the purpose of the Association;',
          '(xii) Generally to adopt such other means, as they may think it advisable, for the administration of the affairs of the Association;',
          '(xiii) To pay all the costs and expenses of and incidental to any of the aforesaid matters and things;',
          '(xiv) To determine who shall be entitled to sign on behalf of the Association bills, notes, receipts, acceptances, endorsements, cheques, leases, releases, contracts and documents;',
          '(xv) To invest and deal with any of the monies of the Association not immediately required for the purposes thereof upon such securities and in such manner as they may think fit and from time to time to vary or realise such investments, and in particular without prejudice to the said generality to place such monies on deposit with any bank or banks;',
          '(xvi) To open and operate an account in a bank duly approved of by the Governing Body;',
          '(xvii) To accept property to be held by the Association (1) for the general purposes of the Association, or (2) on Special Trusts, either as original Trustees or as new Trustees of a Trust already existing, or (3) as base or passive Trustees without undertaking the management or administration of such property;',
          '(xviii) To call for, inspect or cause an inspection to be made of the books of accounts and any other records of the Branches at any time at any place the Governing Body may so direct.',
        ]),
      ),
    },
    {
      articleNumber: '67',
      title: 'Minutes of General Meetings',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi(
        'The Governing Body shall cause to be kept Minutes of all proceedings of General Meetings of the Association which shall contain a fair and correct summary of the proceedings thereof and a book containing such Minutes shall be kept at the Administrative office of the Association and shall be open to the inspection of any member of the Governing Body. The Chairman of the meeting shall exercise absolute discretion with regard to the inclusion in the Minutes of any matter which, in his opinion, could reasonably be regarded as defamatory of any person or is irrelevant or immaterial to the Association.',
      ),
    },
    {
      articleNumber: '68',
      title: 'Minutes of Governing Body / Executive Committee Meetings',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi('The Governing Body shall also cause to be kept Minutes of all proceedings of meetings of the Governing Body and the Executive Committee.'),
    },
    {
      articleNumber: '69',
      title: 'Account Books',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: doc(
        p('The Governing Body shall cause to be kept proper books of accounts with respect to:'),
        bulletList([
          '(a) all sums of money received and expended by the Association and matters in respect of which the receipts and expenditure take place;',
          '(b) the assets and liabilities of the Association.',
        ]),
      ),
    },
    {
      articleNumber: '70',
      title: 'Inspection of Accounts',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi(
        'The books of accounts shall be kept at the Administrative office of the Association or at such other place as the Governing Body shall think fit and shall be open to inspection by the Governing Body during business hours.',
      ),
    },
    {
      articleNumber: '71',
      title: 'Determination of Conditions & Regulations about Inspection of Accounts and Books',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi(
        'The Governing Body shall from time to time determine whether and to what extent and at what time and place and under what conditions or regulations the accounts and books of the Association or any of them shall be open to the inspection of the members who are not members of the Governing Body and no member (not being a member of the Governing Body) shall have any right of inspecting any account book or documents of the Association except as conferred by law or authorized by the Governing Body or by the Association in General Meeting.',
      ),
    },
    {
      articleNumber: '72',
      title: 'Preparation of Income & Expenditure Account',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi(
        'The Governing Body shall cause to be prepared and laid before the Association in General Meeting an Income and Expenditure Account, Balance Sheet and Reports of the Governing Body and Auditors.',
      ),
    },
    {
      articleNumber: '73',
      title: 'Arrangement of Income & Expenditure Account',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi(
        "The Income and Expenditure account shall show, arranged under the most convenient heads, the amount of gross income distinguishing the several sources from which it has been derived, and the amount of gross expenditure, distinguishing the expenses of establishment, salaries and other like matters. Every item of expenditure fairly chargeable against the year's income and expenditure may be laid before the meeting.",
      ),
    },
    {
      articleNumber: '74',
      title: 'Balance Sheet',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi('The Balance Sheet shall contain a summary of the property and assets and liabilities of the Association made up to the previous 31st day of March.'),
    },
    {
      articleNumber: '75',
      title: 'Circulation of Income & Expenditure Account',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: doc(
        p('A copy of such Income and Expenditure Account and Balance Sheet, together with the Reports of the Auditors and of the Governing Body shall, at least a week previous to the meeting, be sent to the members of the Association and a copy shall also be deposited at the Administrative office of the Association for the inspection of the members of the Association during a period of at least seven days before the meeting:'),
        proviso('Provided that delivery of a copy of such Income and Expenditure Account and Balance Sheet at the Office of each Branch, shall be deemed to be sufficient notice thereof to every member of such Branch.'),
      ),
    },
    {
      articleNumber: '76',
      title: 'Special Appointment',
      section: 'governing_body_powers' as const,
      isRepealed: false,
      content: multi(
        'That a person, because of his experience and service to the Association may be appointed annually by the Governing Body, with the appropriate designation. His expenses in visiting the Branches, as approved by the Governing Body, will be met by the Head Office.',
      ),
    },
    // STATE COUNCIL (DELETED)
    {
      articleNumber: '77–91',
      title: 'State Council (Deleted)',
      section: 'state_council' as const,
      summary: 'Articles 77 to 91 were deleted at the Annual General Meeting in 1985.',
      isRepealed: true,
      content: multi('Articles 77 to 91 deleted (AGM 1985).'),
    },
    // BRANCHES
    {
      articleNumber: '92',
      title: 'Establishment of Branches',
      section: 'branches' as const,
      isRepealed: false,
      content: multi(
        'The Governing Body shall have powers to establish Branches of the Association as administrative units in towns with separate local administrations or in areas to be decided by the Governing Body, provided that in the case of a town with more than one local administration, the Governing Body shall be empowered to combine the areas administered by two or more such administrations to form a single Branch, and provided further that in the case of a town with a single local administration, the Governing Body shall be empowered to separate the area administered by it into two or more Branches of the Association.',
      ),
    },
    {
      articleNumber: '93',
      title: 'Designation of Branches',
      section: 'branches' as const,
      isRepealed: false,
      content: multi(
        'Each Branch shall be designated by the name of the area it serves but in the case of areas out of towns having more than one Branch the Governing Body shall be empowered to designate the Branches.',
      ),
    },
    {
      articleNumber: '94',
      title: 'Number of Members Forming a Branch',
      section: 'branches' as const,
      isRepealed: false,
      content: multi('No Branch shall consist of less than 25 members provided that the Governing Body shall have the power to relax this numerical limit in exceptional cases.'),
    },
    {
      articleNumber: '95',
      title: 'Branch Office or Designated Address',
      section: 'branches' as const,
      isRepealed: false,
      content: multi(
        'Each Branch shall have an office or a designated address within the jurisdiction of the Branch, decided every year after the Annual General Meeting, situated at such place as determined by the Branch Committee. In addition, the Branch shall have an official email ID, and this shall be used for all correspondence with Head Office and with members, including AGM notices and election-related matters. The Branch shall inform Head Office and its members of any changes in its designated address and email ID.',
      ),
    },
    {
      articleNumber: '96',
      title: 'Annual General Meeting (Branch)',
      section: 'branches' as const,
      summary: 'Held April–August; 45-day Head Office intimation; 14-day member notice (Appendix IV); written queries 8 days prior; Appendix VI handover.',
      isRepealed: false,
      relatedAppendices: ['IV' as const, 'VI' as const],
      content: doc(
        p('Each Branch shall hold a General Meeting as its Annual General Meeting in addition to any other meetings in that year. All General Meetings other than Annual General Meetings shall be called Extraordinary General Meetings. The Annual General Meetings shall be held between the months of April and August each year. At all such meetings, ordinarily the Governing Body Member in charge of the State/Union Territory shall be the Returning Officer and preside over the meeting and election. In case the Governing Body Member cannot attend, the President-in-Chief will nominate a representative to preside and conduct the election, in the capacity of Returning Officer. However, the President-in-Chief may himself preside over the meeting and the election and will serve as Returning Officer.'),
        proviso('Provided that a member standing for election will not have any role to play in the electoral process before and during the elections.'),
        proviso('Provided that the existing Branch Committee through its President or Honorary Secretary shall inform the Head Office in writing, at least 45 days earlier, of the proposed date of the Annual General Meeting, after consultation with the Governing Body Member in charge of the State/Union Territory and shall receive Head Offices’ confirmation in writing at least 30 days prior to the proposed date for the Annual General Meeting.'),
        proviso("Provided that at least fourteen days' notice (Appendix IV) is given to members (exclusive of the day on which the notice is served or deemed to be served, but inclusive of the day for which the notice is given) of the Annual General Meeting specifying the place, the date and the hour of the meeting, and the name of the Returning Officer, as specified in this Article. A copy of the notice and the Annual Report comprising Minutes of the previous Annual General Meeting, Audited Annual Accounts and the Honorary Secretary’s Report must be sent to Head Office simultaneously, for its records."),
        proviso('Provided that any queries on the Annual Report, including accounts, shall be submitted in writing to the Branch office or designated address at least eight days before the date of the Annual General Meeting, to enable the queries to be satisfactorily answered. Only written queries will be answered at the Annual General Meeting. All written queries must be addressed to the Honorary Secretary of the Branch.'),
        proviso('Provided that if, for any exceptional reason the Annual General Meeting cannot be held within the specified period, namely between the months of April and August, the existing Branch Committee shall seek the permission of the President-in-Chief in writing through the Governing Body Member in charge of the State/Union Territory, not later than 31 July, stating the reason for the delay and requesting permission to hold the Branch AGM as early as possible or at such time as the President-in-Chief may determine, and thereupon an Annual General Meeting will be held, failing which the Governing Body may dissolve the Branch Committee and appoint an Ad-hoc Committee which shall have all the powers of a Branch Committee elected at an Annual General Meeting.'),
        proviso('Provided that the authority of the Branch Committee will cease on serving notice for the Annual General Meeting, except in the case of routine administrative matters, including the collection of members’ subscriptions. For any matter beyond this, including those related to the Annual General Meeting, the Branch Committee will work under the direction and supervision of the Governing Body Member in charge of the State/Union Territory.'),
        proviso('Provided that before the commencement of the Annual General Meeting, the President / Honorary Secretary, on behalf of the Branch Committee, will hand over all files, documents, keys, Books of Accounts, bank-related documents etc (Appendix VI), under a covering letter, to the Governing Body Member in charge of the State/Union Territory / Returning Officer, as specified in this Article; including all sealed envelopes with applications from members seeking election to the Branch Committee, and an updated membership list of eligible voters, duly signed by the President, and the Honorary Secretary / Honorary Treasurer.'),
        proviso('Provided that immediately on the conclusion of the Annual General Meeting, all files, documents, keys, Books of Accounts, Bank-related documents etc (Appendix VI), handed over to the Returning Officer, as specified in this Article, will be in turn handed over to the newly elected President.'),
      ),
    },
    {
      articleNumber: '97',
      title: 'Calling of Extraordinary General Meetings (Branch)',
      section: 'branches' as const,
      isRepealed: false,
      content: multi(
        'The President of the Branch Committee may, whenever he thinks fit, call an Extraordinary General Meeting and the Honorary Secretary shall do so upon a requisition in writing of not less than 10 per cent of the members of the Branch. Any requisition so made must state the object or objects of the meeting proposed to be called and must be signed by the requisitionists and be deposited at the Branch Office or designated address specified in Article 95, provided that such requisition may consist of several copies of the same form/document, each signed by one or more of the requisitionists.',
      ),
    },
    {
      articleNumber: '98',
      title: 'Calling of General Meetings by Head Office',
      section: 'branches' as const,
      isRepealed: false,
      content: multi(
        'The President-in-Chief or the Governing Body may request the Honorary Secretary of a Branch in writing to call a General Meeting. If the Honorary Secretary does not proceed to do so within 21 days from the date of his being requested to call a meeting, the President-in-Chief may himself convene the meeting, but the meeting so convened shall be held within three months from the date of the request being made.',
      ),
    },
    {
      articleNumber: '99',
      title: 'Quorum for Branch General Meetings',
      section: 'branches' as const,
      summary: '50 members or 20% of the Branch Roll present in person, whichever is less.',
      isRepealed: false,
      content: multi(
        'Fifty members or 20 percent of the number of members on the Rolls of the Branch present at the commencement of the meeting in person, whichever is less, shall be a quorum for a Branch General Meeting.',
      ),
    },
    {
      articleNumber: '100',
      title: 'Articles to Apply Mutatis Mutandis to Branch General Meetings',
      section: 'branches' as const,
      isRepealed: false,
      content: multi(
        'The provisions of Articles 16, 18, 19, 20, 21, 22, 23, 24, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 45 and 51 relating to General Meeting of the All-India Body shall apply mutatis mutandis to General Meetings of Branches.',
      ),
    },
    {
      articleNumber: '101',
      title: 'Branch Committees',
      section: 'branches' as const,
      summary: 'President, up to 3 VPs, and 5–10 Committee Members; age 25+ for Office Bearers; max 2 from one family; 8-day sealed nominations (Appendix V).',
      isRepealed: false,
      relatedAppendices: ['V' as const],
      content: doc(
        p('Each Branch Committee shall consist of a President, not more than three Vice Presidents and at least five but not more than ten members, who shall be elected by the members of the Branch (aged 18 years and above) at an Annual General Meeting and shall hold office till the next Annual General Meeting. The Committee shall, from amongst its members, elect an Honorary Secretary and an Honorary Treasurer and, if it deems necessary, an Additional Honorary Secretary and an Additional Honorary Treasurer.'),
        p('No individual shall hold office in more than one of the following posts: President / Vice President / Honorary Secretary / Honorary Treasurer / Additional Honorary Secretary / Additional Honorary Treasurer.'),
        proviso('Provided that the Committee members who are not office bearers shall be 18 years of age or above.'),
        proviso('Provided further that until attaining the age of 25, a member will not be eligible to hold the offices of President / Vice President / Honorary Secretary / Honorary Treasurer / Additional Honorary Secretary / Additional Honorary Treasurer.'),
        proviso('Provided that ordinarily, not more than two individuals from any family can serve simultaneously on a Branch committee. However, an exception to this provision may be made to include a third member of the family with special permission of the Returning Officer in consultation with the President-in-Chief.'),
        proviso('Provided that a maximum of only two members of a family can hold the office of President / Vice President / Honorary Secretary / Honorary Treasurer / Additional Honorary Secretary / Additional Honorary Treasurer.'),
        proviso('Provided that no two members of a family shall be the authorised signatories of any bank account and financial transactions of the Branch.'),
        proviso('Provided that members who are eligible and wish to stand for election for a position on the Branch Committee must submit their application in the prescribed format (Appendix V) duly completed, proposed and seconded, and in a sealed envelope, to the Branch Office or designated address according to Article 95, at least eight days before the date of the Annual General Meeting of the Branch (exclusive of the day on which the notice is served or deemed to be served, but inclusive of the day for which notice is given). Additionally, the candidate may email a scanned copy of his application to the Governing Body Member before the last date. Each candidate will fill in only one application indicating the post/posts for which he is standing for election.'),
        p('The sealed envelopes, super-scribed with the position/s a member is seeking election to, will be opened 24 hours before the Annual General Meeting by the Returning Officer, and the candidate’s name, position contested, proposer and seconder will be recorded in a Register solely for the purpose of the Branch’s AGM year after year. The Returning Officer will also record the final results in the same Register, including the votes polled, with his signature and date.'),
        p('Within seven days of the conclusion of the Annual General Meeting, the newly elected President / Honorary Secretary will communicate / send the following details to Head Office:'),
        bulletList([
          '1. The newly elected Branch Committee – names and contact details',
          '2. A copy of the Annual Report which should comprise: Minutes of the previous Annual General Meeting, Audited Annual Accounts and the Secretary’s Report, all duly passed at the meeting, and signed by the newly elected President and Honorary Secretary.',
        ]),
      ),
    },
    {
      articleNumber: '102',
      title: 'Filling of Casual Vacancies',
      section: 'branches' as const,
      isRepealed: false,
      content: doc(
        p('Any position on the Branch Committee not filled at the Annual General Meeting and any casual vacancy occurring thereafter may be filled by the members of the Branch Committee.'),
        proviso('Provided that no member may be co-opted within thirty days of the Branch Annual General Meeting, without the permission of the Governing Body.'),
        proviso('Provided that not more than two members in total may be co-opted without the permission of the Governing Body.'),
        proviso('Provided that a co-opted member will not hold the post of an Office Bearer - President / Vice President / Honorary Secretary / Honorary Treasurer / Additional Honorary Secretary / Additional Honorary Treasurer - for the rest of the term of the Committee, except with the permission of the Governing Body.'),
        proviso('Provided that a co-opted member will not vote at a Committee meeting to elect the Honorary Secretary or Honorary Treasurer.'),
      ),
    },
    {
      articleNumber: '103',
      title: 'Ceasing of Membership of Branch Committee',
      section: 'branches' as const,
      isRepealed: false,
      content: doc(
        p('A member of the Branch Committee shall cease to be a member thereof if:'),
        bulletList([
          '(a) he retires from office upon giving notice in writing to the Honorary Secretary, which takes effect from the date of acceptance by the Branch Committee;',
          '(b) he ceases to be a member of the Association;',
          '(c) he absents himself from three consecutive meetings of the Committee without leave of absence from the Branch Committee;',
          '(d) his subscriptions are in arrears for more than three months;',
          '(e) by resolution at a General Meeting of the Branch he is removed from the Branch Committee before the expiry of his period of office;',
          '(f) he is found to be of unsound mind by a Court of Competent jurisdiction;',
          '(g) he is adjudged insolvent;',
          '(h) he shows disloyalty to the Constitution of India;',
          '(i) he is punished with imprisonment for an offence.',
        ]),
      ),
    },
    {
      articleNumber: '104',
      title: 'Meetings of Branch Committee',
      section: 'branches' as const,
      summary: 'First meeting elects Hon. Secretary, Hon. Treasurer, and 2–4 Bank Signatories (Hon. Treasurer mandatory; min. 2 joint signatories); monthly meetings thereafter.',
      isRepealed: false,
      content: doc(
        p('The first meeting of the Branch Committee shall be held as soon as possible after the Annual General Meeting at which it was constituted to elect the Honorary Secretary and the Honorary Treasurer, and to pass a Resolution to nominate between two and four Bank Signatories; and it will be mandatory that the Honorary Treasurer is one signatory. All bank accounts must be operated with at least two joint signatories. Thereafter, the Committee shall ordinarily meet once a month. The Agenda of such meetings must include accounts matters including bank balances, subscriptions collected in the previous month, remittance of Head Office dues (quarterly), status of investments; Head Office correspondence; events planned and a report on events conducted, new member applications, details of next meeting, and any other business.'),
        p('At all such meetings the President-in-Chief or his representative, if he so desires, shall preside.'),
      ),
    },
    {
      articleNumber: '105',
      title: 'Quorum for Committee Meetings',
      section: 'branches' as const,
      isRepealed: false,
      content: multi('The quorum for all Branch Committee Meetings shall be one-third of the total strength of the Committee, any fraction contained in that one-third being rounded off as one.'),
    },
    {
      articleNumber: '106',
      title: 'Administration of Branch Affairs',
      section: 'branches' as const,
      isRepealed: false,
      content: multi(
        'Each Branch Committee under the general control of its President shall be responsible for the administration of the affairs of its Branch and shall deal with all matters of local concern or interest and shall promote the objects of the Association as set out in the Memorandum of Association and in these Articles.',
      ),
    },
    // POWERS OF BRANCH COMMITTEE
    {
      articleNumber: '107',
      title: 'Powers of Branch Committee',
      section: 'branch_committee_powers' as const,
      isRepealed: false,
      content: doc(
        p('Without prejudice to the general powers contained in the last preceding Article, a Branch Committee, constituted under the Memorandum and Articles of Association and acting under the management and control of the Governing Body, shall have the following powers:'),
        bulletList([
          '(i) To appoint a person or persons previously approved by a specific Resolution of the Governing Body to accept and hold in trust for the Branch any property or any special funds or endowments belonging to the Branch or in which it is interested or for purposes previously approved by the Governing Body, and to execute and do all such documents and things as may be requisite, subject to the approval of the Governing Body in relation to any such Trust or Society;',
          '(ii) To appoint and at their discretion to remove or suspend such officers, clerks and servants for permanent, temporary or special services as they may think fit and to determine their powers and duties, and fix their salaries or emoluments;',
          '(iii) Subject to the approval of the Governing Body, to deal with the reserves and special funds for the time being in the hands of the Branch Committee and in such manner as they shall think fit and to resort to the same for any of the current debts or liabilities of the Branch;',
          '(iv) To determine who shall be entitled to sign on behalf of the Branch bills, notes, receipts, acceptances, endorsements, cheques, leases, releases, contracts and documents;',
          '(v) To invest in Government or other securities or to place in Fixed Deposit with any bank or Central or State Government-owned company, any surplus beyond what shall be necessary to meet working expenses; Provided these investments are made in accordance with the "Indian Trust Act";',
          '(vi) Generally to adopt all such means, as they may think fit, for the administration of the affairs of the Branch;',
          '(vii) To pay all the costs and expenses of and incidental to any of the aforesaid matters and things;',
          '(viii) To open and operate an account in a bank duly approved by the Branch Committee;',
          '(ix) To accept property to be held by the Association: (1) for the general purposes of the Association, or (2) on Special Trusts, either as original Trustees or as new Trustees of a Trust already existing, or (3) as base or passive Trustees without undertaking the management for administration of such property.',
          '(x) The Branch Committee will be responsible for maintaining books of accounts, filing of annual returns and for all financial matters in relation to Income Tax, Municipal Tax, Property Tax, or any other obligations or statutory Government regulations.',
        ]),
      ),
    },
    {
      articleNumber: '108',
      title: 'Articles to Apply Mutatis Mutandis to Branch Committees',
      section: 'branch_committee_powers' as const,
      isRepealed: false,
      content: multi(
        'The provisions of Articles 45, 50, 51, 52, 54, 57, 58, 59, 62, 63, 64, 67, 68, 69, 70, 71, 72, 73, 74, and 75 relating to the Governing Body shall apply mutatis mutandis to Branch Committees.',
      ),
    },
    {
      articleNumber: '109',
      title: 'Contributions of Branches',
      section: 'branch_committee_powers' as const,
      summary: "Each Branch contributes P-in-C's Welfare Fund + 40% of Basic Subscription to Head Office.",
      isRepealed: false,
      content: doc(
        p('Each Branch must contribute the amounts for the President-in-Chief’s Fund for Members’ Welfare and 40 per cent of the Basic Subscription of its members, received during the period under consideration to the Head Office for the General Fund.'),
        p('And provided that the Governing Body Member in charge of the State/Union Territory or the person designated by the President-in-Chief, should visit the Branches in the State/Union Territory ordinarily once a year, preferably for the AGM of the Branch, and the Branch should make arrangements for the local conveyance and accommodation for the person.'),
      ),
    },
    {
      articleNumber: '110',
      title: 'Remittance to Head Office',
      section: 'branch_committee_powers' as const,
      isRepealed: false,
      content: multi(
        'Each Branch shall remit all dues collected on behalf of the Head Office on account of the Basic Subscriptions and the President-in-Chief’s Fund for Members’ Welfare, ordinarily payable once a quarter, viz 15 June, 15 September, 15 December and 15 March.',
      ),
    },
    {
      articleNumber: '111',
      title: 'Failure to Remit Dues to Head Office',
      section: 'branch_committee_powers' as const,
      isRepealed: false,
      content: multi(
        'In the event of a Branch failing for whatever cause to remit all dues collected on behalf of the Head Office on account of the Basic Subscriptions and the President-in-Chief’s Fund for Members’ Welfare for two consecutive quarters, the Governing Body shall direct the Honorary General Secretary to serve a demand for all dues on the President, Honorary Secretary and Honorary Treasurer of the Branch. If in spite of the demand the dues are not remitted, the Governing Body may take such action as it thinks fit under these Articles.',
      ),
    },
    {
      articleNumber: '112',
      title: 'Branches to be Self-Supporting',
      section: 'branch_committee_powers' as const,
      isRepealed: false,
      content: multi(
        'Each Branch shall be self-supporting and the Association shall on no account be liable for any debts incurred by or on behalf of it. Provided that the Governing Body may for special reasons contribute to the support of any Branch or place at its disposal such amounts from the General Fund as it thinks fit.',
      ),
    },
    {
      articleNumber: '113',
      title: 'Dissolution of Branches',
      section: 'branch_committee_powers' as const,
      isRepealed: false,
      content: doc(
        p('The Governing Body may at any time after due inquiry determine that a Branch shall be dissolved if the Branch or its Committee shall, in the opinion of the Governing Body, be guilty of wilful disregard of the Articles or of any conduct detrimental to the interests of the Association or the Community or shall incur any liability not provided for under these Articles which its members are unable or unwilling to satisfy or be found unable to pay its expenses:'),
        proviso('Provided that the Governing Body, if it deems fit, may instead of dissolving a Branch, dissolve the Committee of a Branch and establish an Ad-hoc Committee to administer the Branch until a General Meeting of the Branch is convened by the Ad-hoc Committee or the President-in-Chief, and the Governing Body shall be deemed always to have had the power to dissolve a Branch Committee and to appoint an Ad-hoc Committee to administer the affairs of the Branch; such an Ad-hoc Committee shall have all the powers of a Branch Committee elected at a General meeting.'),
      ),
    },
    {
      articleNumber: '114',
      title: 'Funds of Dissolved Branches',
      section: 'branch_committee_powers' as const,
      isRepealed: false,
      content: doc(
        p('On the dissolution of any Branch, all its funds, properties and books shall be made over to the Governing Body after payment of debts and liabilities and such funds, properties and books shall vest in the Association:'),
        proviso('Provided that any Special and Trust funds and properties for any special purposes not acquired out of income of the Association or out of gifts or donations made to the Association as such, shall be disposed of in such manner as the Governing Body shall determine.'),
      ),
    },
    // MISCELLANEOUS PROVISIONS
    {
      articleNumber: '115',
      title: 'Seal of the Association',
      section: 'miscellaneous' as const,
      isRepealed: false,
      content: doc(
        boldP('115. (a) ', 'The Governing Body shall provide a Common Seal for the purpose of the Association, and shall have power from time to time to destroy the same and substitute a new Seal in lieu thereof, and the Governing Body shall provide for the safe custody of the Seal for the time being and the Seal shall never be used except by the authority of the Governing Body previously given and in the presence of at least two members of the Governing Body and the Honorary General Secretary or some other person appointed by the Governing Body for the purpose. Every deed or other instrument to which the Seal of the Association is required to be affixed shall, unless the same is executed by a duly constituted attorney, be signed by at least two members of the Governing Body and the Honorary General Secretary or some other person appointed by the Governing Body for the purpose.'),
        boldP('115. (b) ', 'The Association or its Governing Body or Branches shall sue or be sued only in the name of the Honorary General Secretary of the Association for the time being, or any such person who will be appointed or nominated by the Governing Body for the occasion.'),
      ),
    },
    {
      articleNumber: '116',
      title: 'Appointment of Auditors',
      section: 'miscellaneous' as const,
      summary: 'Audited Accounts of the Branch must be submitted to Head Office within 7 days of its AGM.',
      isRepealed: false,
      content: doc(
        p('Certified Auditors shall be appointed by the Association and Branches at their Annual General Meetings, after the elections are completed, for the purpose of finalising their accounts for the financial year.'),
        proviso('Provided that for good reasons the auditors are not appointed or those appointed cannot or do not function, the auditors may be appointed in the case of the Association at a meeting of the Governing Body and in the case of a Branch, with the permission of the Governing Body, by the Branch Committee.'),
        p('A copy of the Audited Accounts of the Branch must be submitted to the Head Office within seven days from the date of its Annual General Meeting, and necessary acknowledgement must be obtained.'),
      ),
    },
    {
      articleNumber: '117',
      title: 'How Notice to be Given to Members',
      section: 'miscellaneous' as const,
      isRepealed: false,
      content: doc(
        p('A notice may be served by the Association on any member by:'),
        bulletList([
          '(a) giving it to him personally, or by sending it to an electronic mail ID supplied by him to the Association, or',
          '(b) sending it by post to the address in India supplied by him to the Association, or',
          '(c) sending it to the Honorary Secretary of the Branch on the Roll of which his name is entered for transmission, or',
          '(d) by advertisement in one or more newspapers as the Governing Body may from time to time direct.',
        ]),
        proviso('Except for clause (c) above, notices may be served by Branches in the same manner.'),
      ),
    },
    {
      articleNumber: '118',
      title: 'How Articles to be Amended',
      section: 'miscellaneous' as const,
      isRepealed: false,
      content: multi(
        'The Articles of Association for the time being in force or any of them may be amended or repealed by a resolution passed by a majority of not less than three-fourths of such members entitled to vote as are present in person or by proxy at a General Meeting of the Association called in accordance with these Articles.',
      ),
    },
    {
      articleNumber: '119',
      title: 'Governing Body Supreme Executive Authority',
      section: 'miscellaneous' as const,
      isRepealed: false,
      content: multi(
        'The Governing Body, subject to the supremacy of the General Body, is the executive authority for the interpretation of these Articles and decisions on any matter affecting the Association and not provided for in these Articles.',
      ),
    },
  ],
  appendices: [
    {
      appendixNumber: 'Appendix I',
      title: 'Application Form for Membership',
      articleRef: 'Article 2',
      content: doc(
        boldP('APPLICATION FORM FOR MEMBERSHIP TO THE ________________ BRANCH', ' (To be filled in by each individual applicant)'),
        p('To: The Honorary Secretary, The All-India Anglo-Indian Association, ________________ Branch'),
        p('Dear Sir/Madam, I would like to apply for membership of the ________________ Branch of The All-India Anglo-Indian Association. I declare that: [ ] I have made no previous application to any Branch that has been rejected; OR [ ] I was a member of the ________________ Branch from ________ to ________ (No-Objection Certificate from my previous Branch is attached). I shall abide by all the rules and regulations as mentioned in the Memorandum and Articles of Association.'),
        boldP('Applicant Particulars:', ''),
        bulletList([
          'Name (in full) / (nee) & Name-change details (attach affidavit before First-Class Executive Magistrate if applicable)',
          'Date and place of birth',
          'School and college attended / Educational qualification / Profession',
          'Residential address & Office address',
          'Mobile number & Email ID',
          'Gross monthly income (individual)',
          'If married: spouse’s name (including maiden name of wife) & whether spouse is a member / has applied',
          'Father’s name, occupation, place and date of birth; Paternal grandfather’s name and place of birth; whether they are/were members of The AIAIA and which Branch',
          'Current or past membership in any other Anglo-Indian organisation (name & period)',
          "Children's details (Name, Date of Birth, Studying/working in — slots 1 to 4)",
        ]),
        boldP('Declaration:', ''),
        p('I solemnly declare that I am an Anglo-Indian in terms of the three conditions: (i) whose mother tongue is English; (ii) whose father or any of whose progenitors in the male line is or was of European descent; and (iii) who is domiciled within the territory of India and is or was born within such territory of parents who are or were permanently resident therein, or who is a naturalised Indian citizen. I give consent to The All-India Anglo-Indian Association to check or search documents pertaining to my antecedents in church or government records or any other place or places as deemed necessary.'),
        p('Proposed by & Seconded by (with signatures). All applications must be supported by a copy of the applicant’s baptism certificate and a copy of the name change affidavit, if applicable.'),
      ),
    },
    {
      appendixNumber: 'Appendix II',
      title: 'Application Form for Life Membership',
      articleRef: 'Article 7(ii)',
      content: doc(
        boldP('APPLICATION FORM FOR LIFE MEMBERSHIP', ' (To be filled in by each individual applicant)'),
        p('To: The President-in-Chief, The All-India Anglo-Indian Association'),
        p('Dear President-in-Chief, I wish to apply for Life Membership of The All-India Anglo-Indian Association. I have been a member of the ______________________ Branch since the year _________________.'),
        bulletList([
          'Name',
          'Date of birth',
          'Profession',
          'Email address & phone number',
        ]),
        p('I look forward to the Governing Body giving its approval to my application. I shall continue to be an active member and serve my Branch as I have all these years.'),
        proviso('Branch Committee Recommendation: "Our Branch Committee has discussed this matter and recommends this application for Life Membership." — Signed by President, Honorary Secretary, and Date.'),
      ),
    },
    {
      appendixNumber: 'Appendix III',
      title: 'Declaration Form for Non Anglo-Indian Spouse / Child / Mother (SOAM / COAM / MOAM)',
      articleRef: 'Article 7(v)',
      content: doc(
        boldP('DECLARATION FORM FOR NON ANGLO-INDIAN FAMILY MEMBERS', ' — Spouse of a Member (SOAM), Non Anglo-Indian Child of a Member (COAM), Non Anglo-Indian Mother of a Member (MOAM)'),
        p('To: The Honorary Secretary, The All-India Anglo-Indian Association, ________________ Branch'),
        p('Dear Sir/Madam, I, ________________________, a member of the Branch, would like my Spouse / Child / Mother, who is not an Anglo-Indian, to participate in activities and functions organised by the Association. Given below are a few personal details of the person:'),
        bulletList([
          'Full Name (please put maiden name in case of wife and mother)',
          'Date of Birth & Community',
          'Address',
          'Email & Phone number',
          'Profession',
        ]),
        p('Signatures: (Signature of member) and (Signature of Spouse / Child / Mother) with Date.'),
      ),
    },
    {
      appendixNumber: 'Appendix IV',
      title: 'Notice and Agenda for Branch Annual General Meetings',
      articleRef: 'Article 96',
      content: doc(
        boldP('PRIVATE · FOR MEMBERS ONLY — NOTICE OF BRANCH ANNUAL GENERAL MEETING', ''),
        p('The Annual General Meeting of the ________________ Branch for the year _______-_______ will be held at (venue with complete postal address), on (day, date) at (time). _______________________ is the Election Officer.'),
        boldP('Agenda:', ''),
        bulletList([
          '1. To confirm the Minutes of the Annual General Meeting held on (date of last AGM)',
          '2. To discuss matters arising from the Minutes',
          '3. To consider and pass the Income and Expenditure Accounts for the year ended 31 March ______',
          '4. To consider and adopt the Annual Report for the year _______-_______',
          "5. Branch President's Address",
          '6. To elect the Branch President, not more than 3 Vice Presidents and at least 5 Committee Members, but not exceeding 10',
          '7. To appoint an Auditor as per Article 116 of the Articles of the Association',
          '8. Any other business',
        ]),
        boldP('Statutory Notes Included in Notice:', ''),
        bulletList([
          '1. Eligibility to vote / stand / propose / second / appoint proxies: 3+ months standing with subscriptions paid up-to-date per Article 7; Senior Student Members eligible only for Committee Member; Individual & Life Members eligible for President / Vice President / Committee Member.',
          '2. Written nominations (Appendix V) due at the Branch office at least 8 days prior per Article 34 & Article 101.',
          '3. Executed Proxy instruments must be deposited at least 72 hours prior, supported by medical certificate (illness), affidavit (out of station), or employer certificate (on duty).',
          '4. All written queries on Accounts, Matters Arising, or the Annual Report must be addressed to the Honorary Secretary at least 8 days before the AGM.',
        ]),
      ),
    },
    {
      appendixNumber: 'Appendix V',
      title: 'Format for Candidature for Election to Branch Committee',
      articleRef: 'Article 101',
      content: doc(
        boldP('NOMINATION FORMAT FOR ELECTION TO BRANCH COMMITTEE', ''),
        p('To: The Honorary Secretary, The All-India Anglo-Indian Association, __________________ Branch'),
        p('I wish to tender my services to the community and offer myself as a candidate for the post of PRESIDENT / VICE PRESIDENT / COMMITTEE MEMBER in the forthcoming Annual General Meeting of the ________________ Branch, to be held on ________________.'),
        p('I have been a member of the Branch since ________________ and my monthly dues are paid till ________________. My candidature is proposed and seconded as indicated below:'),
        bulletList([
          'Candidate Name, Address & Signature',
          'PROPOSED BY: Name, Member since, Monthly dues paid up till, Signature',
          'SECONDED BY: Name, Member since, Monthly dues paid up till, Signature',
        ]),
      ),
    },
    {
      appendixNumber: 'Appendix VI',
      title: 'List of Articles to be Handed Over at Branch Annual General Meeting',
      articleRef: 'Article 96',
      content: doc(
        p('Handed over by the outgoing President / Honorary Secretary under a covering letter to the Returning Officer before the AGM, and in turn handed over to the newly elected President immediately upon conclusion:'),
        boldP('1. Administrative Documents:', ''),
        bulletList([
          'Minutes of monthly meetings for the last five years, at least',
          'Register of attendance of Committee members at the monthly meetings for the last three years, at least',
          'Correspondence with Head Office for the last three years, at least',
          'Correspondence with members, sponsors, donors, vendors, etc. for the last three years, at least',
          'Branch email ID / IDs and password/s',
          'Blank letterheads',
        ]),
        boldP('2. Finance & Bank-Related Items:', ''),
        bulletList([
          'Books of Accounts (last 10 years at least), Monthly accounts (last 5 years), Receipt books (last 3 years)',
          'Internet Banking password/login details, Bank statements (at least 5 years), Bank Pass Books, Cheque Books',
          'Authorised signatory stamps, FD or investment certificates, Correspondence with the Bank/s',
        ]),
        boldP('3. Members, AGM Matters & Branch Assets:', ''),
        bulletList([
          'Branch Rolls / Members database (updated), Membership Application Forms (all records), Subscription Register (3+ years), Subscription Receipt books (1+ year)',
          'Annual Reports (last 10 years at least), AGM Register – Committee nomination details & Members attendance',
          'All Assets (computers, software, furniture), Soft copies of data stored, Stock of collaterals, Trophies, photographs, etc.',
          'If Branch owns/leases an office: Keys, Ownership/tenancy agreements, Rent receipts, Landline/Electricity bills & receipts, Vendor agreements',
        ]),
      ),
    },
  ],
  glossary: [
    {
      term: 'Anglo-Indian',
      category: 'statutory_definition' as const,
      articleRef: '1',
      definition: 'A person whose mother-tongue is English, whose father or any progenitor in the male line is or was of European descent, and who is domiciled in India and born of permanently resident parents (or a naturalized Indian citizen).',
    },
    {
      term: 'Financial Year',
      category: 'finance_funds' as const,
      articleRef: '1',
      definition: 'The statutory accounting and subscription year running from 1 April to 31 March.',
    },
    {
      term: 'Qualifying Subscription',
      category: 'finance_funds' as const,
      articleRef: '7',
      definition: 'The all-in monthly rate of subscription (Basic Subscription + President-in-Chief’s Welfare Fund) determined by Income Categories A through G under Article 7.',
    },
    {
      term: 'Junior Student Member (JSM)',
      category: 'membership_tier' as const,
      articleRef: '5',
      definition: 'A member above 15 years and below 18 years of age. Not entitled to vote, stand for election, or propose/second candidates.',
    },
    {
      term: 'Senior Student Member (SSM)',
      category: 'membership_tier' as const,
      articleRef: '5',
      definition: 'A member above 18 years and below 22 years of age. Entitled to vote and stand for election only for the post of Committee Member (not Office Bearer posts).',
    },
    {
      term: 'Individual Member (IM)',
      category: 'membership_tier' as const,
      articleRef: '5',
      definition: 'A member aged 22 years and above, entitled to vote and eligible to hold any office on the Branch Committee (subject to age 25+ for Office Bearers under Article 101).',
    },
    {
      term: 'Life Member',
      category: 'membership_tier' as const,
      articleRef: '7',
      definition: 'A member aged 50+ with at least 15 years of membership (or a sitting Governing Body member) approved by the Governing Body upon paying Rs 15,000 lump sum to commute Basic Subscriptions. Still contributes to the P-in-C Welfare Fund.',
    },
    {
      term: 'SOAM / COAM / MOAM',
      category: 'membership_tier' as const,
      articleRef: '7',
      definition: 'Non Anglo-Indian Spouse (SOAM), Child (COAM), or Mother (MOAM) of a member declared via Appendix III. May join social/recreational events, has no voting or office rights, and is recorded on a separate Branch Roll.',
    },
    {
      term: 'The Branch Roll',
      category: 'membership_tier' as const,
      articleRef: '9',
      definition: 'The official register maintained by each Branch recording every admitted member’s name, address, occupation, date of joining, rate of subscription, and cessation details.',
    },
    {
      term: 'Family (Election Rule)',
      category: 'governance_elections' as const,
      articleRef: '1',
      definition: 'For election purposes only: spouse, parents, children, siblings, spouses of children, and grandchildren. Ordinarily max 2 from one family on a Branch Committee or holding Office Bearer posts, and never 2 as bank signatories.',
    },
    {
      term: 'Governing Body',
      category: 'governance_elections' as const,
      articleRef: '44',
      definition: 'The central executive authority of the Association comprising the President-in-Chief, 6 elected State/UT members, up to 3 nominated members, and State/UT co-options.',
    },
    {
      term: 'Executive Committee',
      category: 'governance_elections' as const,
      articleRef: '48',
      definition: 'President-in-Chief, Honorary General Secretary, Honorary Treasurer, Additional Hon. Secretary/Treasurer, and up to 4 Vice-Presidents handling ordinary and emergent business for the Governing Body.',
    },
    {
      term: 'Returning Officer',
      category: 'governance_elections' as const,
      articleRef: '96',
      definition: 'Ordinarily the Governing Body Member in charge of the State/UT (or a President-in-Chief nominee) who presides over the Branch AGM and conducts Branch Committee elections.',
    },
    {
      term: 'Proxy',
      category: 'governance_elections' as const,
      articleRef: '37',
      definition: 'An eligible voting member appointed via Article 39 form (deposited 72+ hours prior) to vote for a member unable to attend due to certified illness, out-of-station affidavit, or certified duty.',
    },
    {
      term: 'Special Resolution',
      category: 'governance_elections' as const,
      articleRef: '118',
      definition: 'A resolution to amend or repeal Articles requiring 6 weeks’ notice (Art. 20), Governing Body or Branch sponsorship (Art. 21), and a three-fourths majority vote.',
    },
    {
      term: 'Co-opted Member',
      category: 'governance_elections' as const,
      articleRef: '102',
      definition: 'A member appointed by a Branch Committee to fill an unfilled AGM seat or casual vacancy (max 2 without Governing Body permission; barred from Office Bearer posts or voting for Hon. Sec/Treasurer).',
    },
    {
      term: "President-in-Chief's Fund for Members' Welfare",
      category: 'finance_funds' as const,
      articleRef: '7(A)',
      definition: 'Dedicated welfare component of monthly subscriptions used at the discretion of the President-in-Chief for member welfare and Association objects.',
    },
    {
      term: 'General Fund vs. Capital Fund',
      category: 'finance_funds' as const,
      articleRef: '7(B)',
      definition: 'Basic Subscriptions and General Fund donations fund current expenditure; all other contributions go into the Capital Fund corpus where only investment earnings may be spent.',
    },
    {
      term: 'Income (for Subscription Slab)',
      category: 'finance_funds' as const,
      articleRef: '1',
      definition: 'Gross monthly emoluments including salary, honorarium, business profit, pension, investment interest, and rent (or deemed pension for retirees who took PF/benefits).',
    },
    {
      term: 'Mutatis Mutandis',
      category: 'statutory_definition' as const,
      articleRef: '100',
      definition: 'With the necessary changes in points of detail — applying All-India General Meeting and Governing Body rules to Branch General Meetings and Branch Committees.',
    },
  ],
  faqs: [
    {
      question: 'Who is eligible to become a member of the Association, and what are the age tiers?',
      category: 'membership' as const,
      articleRefs: '1, 2, 5',
      answer: multi(
        'Any Anglo-Indian (as defined in Article 1(ii)) above the age of 15 years may apply to the nearest Branch via Appendix I. Ages 15–18 are Junior Student Members (no voting/election rights); ages 18–22 are Senior Student Members (may vote and contest only for Committee Member); ages 22+ are Individual Members.',
      ),
    },
    {
      question: 'Can a non Anglo-Indian spouse, child, or mother join Branch events?',
      category: 'membership' as const,
      articleRefs: '7',
      answer: multi(
        'Yes. A member may submit the Appendix III Declaration Form for a non Anglo-Indian Spouse (SOAM), Child (COAM), or Mother (MOAM). They may participate in social and recreational activities, but have no voting, office-holding, or meeting-participation rights, and are kept on a separate Roll (not the main Branch Roll).',
      ),
    },
    {
      question: 'When does a member cease to be a member due to unpaid subscriptions?',
      category: 'subscriptions' as const,
      articleRefs: '8, 13, 6',
      answer: multi(
        'Under Article 13(iii), a member ceases to be a member when dues to the Association equal six months’ subscription. Under Article 6, a person struck off under Article 13(iii) cannot be re-admitted to any Branch until all outstanding subscriptions to the parent Branch are cleared (unless both Branch Committees agree otherwise).',
      ),
    },
    {
      question: 'What are the eligibility requirements for Life Membership?',
      category: 'subscriptions' as const,
      articleRefs: '7',
      answer: multi(
        'Under Article 7(i)–(ii), a member must be above 50 years of age, have been a member for at least 15 years (or be a sitting Governing Body member), apply on Appendix II with Branch Committee recommendation, and pay a lump sum of Rs 15,000 upon Governing Body approval. Life Members still pay the prescribed P-in-C Welfare Fund contribution.',
      ),
    },
    {
      question: 'Who is eligible to vote, propose/second, or stand for Branch Committee elections?',
      category: 'branch_agm_elections' as const,
      articleRefs: '34, 101',
      answer: multi(
        'Members of at least 3 months’ standing, aged 18 years and above, whose subscriptions (including any arrears) are paid up-to-date in full at least 8 days before the meeting. To hold an Office Bearer post (President, VP, Hon. Secretary, Hon. Treasurer, or Additional Secretary/Treasurer), a member must be at least 25 years old.',
      ),
    },
    {
      question: 'What is the timeline and notice requirement for a Branch Annual General Meeting?',
      category: 'branch_agm_elections' as const,
      articleRefs: '96, 99',
      answer: multi(
        'Branch AGMs must be held between April and August. Head Office must be informed at least 45 days in advance and confirm at least 30 days prior. Members must receive at least 14 clear days’ notice (Appendix IV). Written queries on the Annual Report or accounts must reach the Hon. Secretary at least 8 days before the AGM.',
      ),
    },
    {
      question: 'How do candidates file nominations for the Branch Committee?',
      category: 'branch_agm_elections' as const,
      articleRefs: '101',
      answer: multi(
        'Candidates must submit one completed Appendix V form (duly proposed and seconded) in a sealed envelope to the Branch Office at least 8 days before the AGM (and may also email a scanned copy to the Governing Body Member). Envelopes are opened 24 hours before the AGM by the Returning Officer.',
      ),
    },
    {
      question: 'Can multiple members of the same family serve on a Branch Committee?',
      category: 'branch_committee' as const,
      articleRefs: '1, 101',
      answer: multi(
        'Ordinarily, at most two individuals from one family (spouse, parents, children, siblings, spouses of children, grandchildren) may serve on a Branch Committee or hold Office Bearer posts (a third requires special Returning Officer + President-in-Chief permission). However, no two members of the same family may ever be authorised signatories of any Branch bank account.',
      ),
    },
    {
      question: 'When are proxy votes allowed at a Branch AGM, and when must they be deposited?',
      category: 'proxies_voting' as const,
      articleRefs: '37, 39, 40',
      answer: multi(
        'Proxies are only valid if the member provides documentary proof of inability to attend: (i) registered medical practitioner certificate for illness, (ii) affidavit for being out of station, or (iii) certificate from immediate superior for being on duty. Executed proxies (Article 39) must be deposited at least 72 hours before the meeting.',
      ),
    },
    {
      question: 'What percentage of Branch collections must be remitted to Head Office, and when?',
      category: 'head_office_finance' as const,
      articleRefs: '109, 110, 111, 116',
      answer: multi(
        'Each Branch must remit 100% of the President-in-Chief’s Welfare Fund collections plus 40% of Basic Subscriptions quarterly on 15 June, 15 September, 15 December, and 15 March. (SOAM/COAM/MOAM contributions are retained 100% by the Branch.) Audited Branch Accounts must be submitted to Head Office within 7 days of the Branch AGM.',
      ),
    },
  ],
}
