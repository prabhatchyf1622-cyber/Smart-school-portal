<!-- AI-readable conversion of PRODUCER_PHASE_IMPLEMENTATION_READY.md. Historical version content is preserved. -->

SMART SCHOOL ADMINISTRATIVE SYSTEM

Master Project Planning & Decision Document

Document Version: 1.7
Last Updated: 5 December 2026
Project Status: Implementation-ready Producer Website specification with shared-backend integration contracts
Version Basis: Version 1.7 preserves Version 1.6 history and adds screen contracts, API mappings, permission enforcement, validation, state transitions and implementation acceptance criteria.

1. PROJECT OVERVIEW

हमारा उद्देश्य एक ऐसा Smart School Administrative System बनाना है, जिसके माध्यम से स्कूल के सभी प्रमुख administrative और academic कार्य डिजिटल तरीके से किए जा सकें।

इस system का उद्देश्य केवल एक सामान्य school website बनाना नहीं है, बल्कि एक ऐसा integrated digital ecosystem तैयार करना है जिसमें स्कूल के Director, Administrator और Teachers अपने-अपने निर्धारित कार्य कर सकें।

भविष्य में Parents और Students को भी इसी ecosystem से संबंधित सुविधाएँ प्रदान की जा सकेंगी।

मुख्य उद्देश्य

स्कूल के administrative कार्यों को digital बनाना।

Students का centralized digital record तैयार करना।

Attendance management को आसान बनाना।

Homework और Assignment management उपलब्ध कराना।

Teachers के academic कार्यों को व्यवस्थित करना।

Fees और financial records का management करना।

School administration को एक centralized platform देना।

भविष्य में Parents और Students के लिए सुविधाएँ विकसित करना।

Data को सुरक्षित रखना और केवल authorized users को access देना।

2. SYSTEM ARCHITECTURE

हमारे system में दो मुख्य products की योजना बनाई गई है।

Product 1: Administrative Website

यह स्कूल के internal management और administration के लिए होगी।

इसमें मुख्य रूप से निम्नलिखित users काम करेंगे:

Director

Administrator

Teachers

इस website के माध्यम से school management, student records, attendance, homework, assignments, academic records और अन्य administrative activities संचालित होंगी।

Product 2: Consumer Mobile Application

यह Parents और Students के लिए बनाई जाएगी।

इसका उद्देश्य उन्हें स्कूल से संबंधित आवश्यक जानकारी और सुविधाएँ उपलब्ध कराना होगा।

भविष्य में इसमें निम्न सुविधाएँ शामिल की जा सकती हैं:

Student profile

Attendance information

Homework updates

Assignment information

School notices

Academic performance

Fees information

Notifications

Parent-school communication

महत्त्वपूर्ण: वर्तमान planning के अनुसार Teachers का मुख्य working interface Administrative Website होगा। Mobile Application का प्राथमिक उद्देश्य Parents और Students को सुविधाएँ देना होगा।

3. SHARED BACKEND ECOSYSTEM

दोनों products अलग-अलग interfaces होंगे, लेकिन इनका backend ecosystem साझा रहेगा।

इसका अर्थ है कि Website और Mobile Application दोनों एक ही centralized backend system से connect होंगे।

Shared Backend Services

Authentication System

Authorization System

Database Management

API Services

Notification Services

File Storage

Real-Time Synchronization

Audit Logs

Backup and Recovery

System Architecture

Administrative Website
↓
Centralized Backend
↓
Centralized Database

Consumer Mobile Application
↓
Centralized Backend
↓
Centralized Database

Website और Mobile Application सीधे database से connect नहीं होंगे। सभी data operations secure backend APIs के माध्यम से किए जाएँगे।

इससे data security, consistency और centralized management बेहतर रहेगा।

4. TECHNOLOGY STACK – FINALIZED DECISIONS

हमने system के लिए निम्न technologies चुनी हैं।

| System Component | Selected Technology |
| --- | --- |
| Backend Runtime | Node.js |
| Backend Language | TypeScript |
| Backend Framework | NestJS |
| Database | PostgreSQL |
| Administrative Website | Next.js |
| Website UI | React |
| Website Language | TypeScript |
| Mobile Application | React Native |
| Mobile Framework | Expo |
| Mobile Language | TypeScript |
| API Communication | REST API |
| Real-Time Communication | WebSockets |

Technology Selection के कारण

Node.js + NestJS + TypeScript

Backend को structured, maintainable और scalable बनाने के लिए।

PostgreSQL

Student records, attendance, fees, users और अन्य structured school data को व्यवस्थित रूप से store करने के लिए।

Next.js + React

Administrative Website विकसित करने के लिए।

React Native + Expo

Android और iOS दोनों platforms के लिए Mobile Application विकसित करने के लिए।

REST API

Website और Mobile Application को backend से connect करने के लिए।

WebSockets

जहाँ आवश्यक हो, वहाँ real-time updates उपलब्ध कराने के लिए।

5. DEVELOPMENT ARCHITECTURE

हमने शुरुआत में Microservices Architecture के बजाय Modular Monolith Architecture अपनाने का निर्णय लिया है।

इसका अर्थ है कि शुरुआत में backend एक centralized application होगा, लेकिन उसके अंदर अलग-अलग modules होंगे।

उदाहरण:

Authentication Module

User Management Module

Student Management Module

Teacher Management Module

Attendance Module

Homework Module

Assignment Module

Fees Management Module

Notification Module

Reports Module

भविष्य में आवश्यकता बढ़ने पर architecture को expand किया जा सकेगा।

6. ROLE-BASED AUTHENTICATION SYSTEM

हमने school administration के लिए एक simplified role structure पर काम करने का निर्णय लिया है।

इसका उद्देश्य अनावश्यक administrative roles बनाए बिना स्कूल के वास्तविक organizational structure के अनुसार system तैयार करना है।

6.1 Director

Number of Accounts: 1

Director के पास Administrator के सभी Functions और Permissions के साथ Director-Specific Functions भी होंगे।

इसमें Administrator की daily responsibilities - Principal-, Accountant- और DEO-related Functions - शामिल हैं। Accountant और DEO अलग login roles नहीं होंगे।

Director-Specific Functions:

Complete School Monitoring

Overall School Performance Reports

Academic Performance Reports

Financial Reports

Administrative Activity Monitoring

Important Administrative Approvals

Major School-Level Decisions

6.2 Administrator

Number of Accounts: 1

Administrator स्कूल के दैनिक administrative कार्यों का मुख्य जिम्मेदार होगा।

Principal, Accountant और DEO के लिए अलग login roles नहीं होंगे; इनसे जुड़ी daily responsibilities Administrator account के अंतर्गत रहेंगी।

मुख्य जिम्मेदारियाँ:

Principal-related Functions

General School Administration

Academic Management

Examination and Results Management

Teacher and Staff Management

Student Management

Admissions Management

Attendance Management

Homework and Assignment Management

School Activities Monitoring

Daily School Operations

Accountant-related Functions

Student Fee Records

Fees and Accounting Management

Payment Records

Financial Data Management

Fee Reports

DEO-related Functions

Data Entry and Record Management (DEO Functions)

Student Data Entry

Student Records Management

Academic Data Entry

School Records Updating

Administrative Data Management

इस प्रकार एक ही Administrator account Principal-, Accountant- और DEO-related daily functions संभालेगा।

6.3 Teachers

Number of Accounts: Multiple

स्कूल में अलग-अलग classes और sections के लिए अलग-अलग Teachers होंगे।

हर Teacher का अपना individual account होगा।

Teacher को login करने के बाद केवल उन्हीं classes और sections से संबंधित कार्यों का access दिया जाएगा, जिनके लिए उसे assign किया गया है।

Teacher Functions

Student Attendance दर्ज करना।

अपनी assigned class की attendance देखना।

Homework दर्ज करना।

Assignments जारी करना।

Notes और study materials उपलब्ध कराना।

Submitted assignments को check करना।

Students के academic records update करना।

आवश्यक academic information दर्ज करना।

Teacher Assignment Example

| Teacher | Assigned Class | Section |
| --- | --- | --- |
| Teacher A | Class 6 | A |
| Teacher B | Class 6 | B |
| Teacher C | Class 7 | A |
| Teacher D | Class 8 | A |
| Teacher E | Class 9 | B |

यह केवल समझाने के लिए उदाहरण है। वास्तविक assignments स्कूल की आवश्यकता के अनुसार निर्धारित होंगे।

7. LOGIN AND ACCESS MANAGEMENT

हमारे system में प्रत्येक authorized user का अपना individual account होगा।

Login Categories

Director Login

Administrator Login

Teacher Login

Accountant and DEO are not separate login roles; their daily functions are handled under the Administrator account.

Security Requirements

Individual User Accounts

Secure Password Storage

Role-Based Access Control

Server-Side Permission Verification

Secure Sessions

Login Rate Limiting

Suspicious Login Detection

Risk-Based CAPTCHA or Additional Verification

Audit Logs

Director को Administrator के सभी Functions और Permissions के साथ Director-Specific permissions मिलेंगी। Administrator और Teachers को उनके निर्धारित role तथा, Teachers के मामले में, assigned class और section के अनुसार permissions मिलेंगी।

किसी user को केवल interface में button छिपाकर restricted नहीं किया जाएगा। Backend पर भी उसकी permissions verify की जाएँगी।

8. DATA MANAGEMENT SYSTEM

हमारे database में school से संबंधित सभी आवश्यक information centralized तरीके से रखी जाएगी।

प्रस्तावित मुख्य data categories:

User Records

User ID

Name

Login Credentials

Assigned Role

Account Status

Student Records

Student ID

Name

Class

Section

Admission Details

Parent Information

Contact Information

Teacher Records

Teacher ID

Name

Subject

Assigned Class

Assigned Section

Account Details

Attendance Records

Student ID

Class

Section

Attendance Date

Attendance Status

Recorded By

Homework Records

Homework ID

Class

Section

Subject

Homework Details

Assigned Date

Submission Date

Assigned Teacher

Assignment Records

Assignment ID

Class

Subject

Assignment Details

Issue Date

Due Date

Evaluation Information

Fees Records

Student ID

Fee Category

Amount

Payment Status

Payment Date

Transaction Reference

ये प्रस्तावित data categories हैं। इनके exact database tables और relationships का design आगे किया जाएगा।

9. SECURITY AND PRIVACY

System में school का महत्वपूर्ण administrative और student-related data रहेगा।

इसलिए security शुरुआत से ही architecture का हिस्सा होगी।

मुख्य security requirements:

Secure Authentication

Role-Based Authorization

Encrypted Network Communication

Secure Password Hashing

Data Access Restrictions

School-Level Data Isolation

Activity Audit Logs

Regular Backups

Recovery Mechanism

Session Management

किसी Teacher को दूसरे Teacher की restricted class का data बिना permission access नहीं करना चाहिए।

इसी तरह Parents और Students को केवल अपने निर्धारित records देखने की अनुमति होगी।

10. PROJECT DEVELOPMENT ROADMAP

हम project को अलग-अलग phases में विकसित करेंगे।

Phase 1: Planning and Requirement Analysis

Project Vision Finalization

Product Structure

System Architecture

Technology Selection

Role Identification

Authentication Planning

Current Status: प्रारंभिक planning काफी हद तक पूरी।

Phase 2: Role and Permission Design

Director Functions

Administrator Functions

Teacher Functions

Login Structure

Class and Section Assignment

Access Permissions

Current Status: Director, Administrator और Teachers की account/role structure Final है; detailed permissions आगे तय होंगी।

Phase 3: Database Design

Database Schema

Student Tables

Teacher Tables

User Tables

Attendance Tables

Homework Tables

Assignment Tables

Fees Tables

Relationships

Phase 4: Backend Development

Authentication

Authorization

API Development

Database Integration

Core Modules

Security Implementation

Phase 5: Administrative Website Development

Login Page

Director Dashboard

Administrator Dashboard

Teacher Dashboard

Student Management

Attendance Management

Homework Management

Assignment Management

Reports

Phase 6: Mobile Application Development

Parent Login

Student Login

Student Information

Attendance Information

Homework Updates

Assignment Updates

Notifications

Phase 7: Integration and Testing

Website-Backend Integration

Mobile App-Backend Integration

Permission Testing

Security Testing

Functional Testing

Device Compatibility Testing

Phase 8: Deployment and Maintenance

Production Deployment

Database Backup Setup

Monitoring

Bug Fixing

Performance Optimization

Future Updates

11. FUTURE EXPANSION PLAN

हमारा architecture भविष्य में नए features जोड़ने के लिए तैयार किया जाएगा।

संभावित future features:

Online Fee Payment

Examination Management

Report Cards

Timetable Management

Library Management

Transport Management

School Notices

Parent-Teacher Communication

Digital Documents

Advanced Analytics

AI-Based Assistance

Automated Reports

इनमें से किसी feature को शुरुआती version में शामिल करना अनिवार्य नहीं है। इन्हें आवश्यकता और development priority के अनुसार जोड़ा जाएगा।

12. PROJECT WORKING METHODOLOGY

हम project को जल्दबाजी में code करना शुरू नहीं करेंगे।

हर बड़े module को निम्न प्रक्रिया से विकसित किया जाएगा:

Requirement समझना।

Existing systems और standard practices का अध्ययन करना।

आवश्यक functions पहचानना।

Design तैयार करना।

Design की logical checking करना।

संबंधित decisions final करना।

Development करना।

Testing करना।

आवश्यक सुधार करना।

Documentation update करना।

हर phase पूरा होने पर उसका status दर्ज किया जाएगा।

13. FINALIZED DECISIONS REGISTER

| No. | Decision | Status |
| --- | --- | --- |
| 1 | System में Administrative Website होगी | Final |
| 2 | Parents और Students के लिए Mobile Application होगी | Final |
| 3 | दोनों products shared backend इस्तेमाल करेंगे | Final |
| 4 | Centralized database architecture होगा | Final |
| 5 | Backend Node.js और NestJS पर आधारित होगा | Final |
| 6 | Backend language TypeScript होगी | Final |
| 7 | Database PostgreSQL होगा | Final |
| 8 | Website Next.js और React से बनेगी | Final |
| 9 | Mobile App React Native और Expo से बनेगी | Final |
| 10 | Android और iOS दोनों supported होंगे | Final |
| 11 | REST API का उपयोग होगा | Final |
| 12 | Real-time updates के लिए WebSockets का उपयोग हो सकता है | Selected |
| 13 | शुरुआत Modular Monolith से होगी | Final |
| 14 | Director का एक account होगा | Final |
| 15 | Administrator का एक account होगा | Final |
| 16 | अलग-अलग Teachers के individual accounts होंगे | Final |
| 17 | Teachers Administrative Website पर काम करेंगे | Final |
| 18 | Teachers को assigned class और section के अनुसार access मिलेगा | Final |
| 19 | Administrator Principal-, Accountant- और DEO-related daily functions संभालेगा | Final |
| 20 | Accountant और DEO अलग login roles/accounts नहीं होंगे | Final |
| 21 | Director के पास सभी Administrator Functions और Director-Specific Functions होंगे | Final |
| 22 | Director Navigation Bar: all 13 options, order and main purposes are finalized; detailed sub-options/workflows remain pending. | Final |
| 23 | Director Top Bar components: School Logo & Name, Search, Notifications, Director Profile, Account Settings and Logout. | Final |
| 24 | Director Dashboard Sections A and B. | Approved |
| 25 | Director Dashboard Section C: separate class/section attendance and a Donut Chart for each class/section. | Approved |
| 26 | Director Dashboard Section D: Classwork & Homework Records, Upcoming Examinations and Recently Published Results. Active Assignments card removed. Director and Administrator may manage and publish the exam schedule. | Approved |
| 27 | Director Dashboard Sections E-I; detailed specifications are recorded in Section 18. | Approved |
| 28 | Administrator functional framework Parts A-G and subgroup names/scopes are recorded in Section 19. | Final |
| 29 | B4 Assignment Management is removed only from Administrator groups; Teacher assignment functions remain. | Final |
| 30 | Part F covers consolidated cross-module reporting/monitoring; source modules retain records, corrections and module-specific responsibilities. | Final |
| 31 | Part G handles school settings/policy configuration and school-side oversight within existing module/shared-backend boundaries. | Final |
| 32 | Part E boundaries for E1, E4 and E5 coordinate with Teachers & Staff, Classes & Sections, Timetable Management, Activity Logs and Reports & Analytics. | Final |
| 33 | Administrator Navigation Options 1-5 are approved; the latest scope for Option 5 is recorded in Section 22.1. | Approved |
| 34 | Timetable Management is an important centralized management component with one central owner; detailed planning scope is recorded in Section 22.2. | Approved |
| 35 | Administrator Navigation Option 6 - Academic Management is proposed; approval is pending. Its proposed scope and audit are recorded in Sections 22.3-22.4. | Proposed / Approval Pending |
| 36 | Administrator Navigation Option 6 - Academic Management is approved after Version 1.4; its seven areas remain connected to Part B and Timetable Management remains centralized. | Approved |
| 37 | Administrator Dashboard Sections A-J are reported as approved in the later project planning record. | Approved status recorded; detailed F-J source text pending |
| 38 | Administrator Dashboard A-E detailed content is supported by retrieved project decisions: Welcome/Overview, School Overview, Today's Attendance, Admissions Overview and Academic Overview. | Approved |
| 39 | Administrator Dashboard F-J detailed content must be confirmed from the original decision record before implementation; no unsupported school-specific fields or policies are inferred. | Pending confirmation |
| 40 | Administrator Navigation Options 7-13 remain pending; proposed structures may be documented as recommendations only. | Pending |
| 41 | Administrator Top Bar detailed design remains pending; the common identity, search, notifications, settings and logout pattern is a recommended proposal. | Proposed / Approval Pending |
| 42 | Teacher interface planning, detailed module workflows, action permissions, database design, APIs, security implementation and acceptance testing are documented as proposed design requirements until separately approved. | Proposed / Approval Pending |

14. DIRECTOR NAVIGATION AND DASHBOARD PLANNING - FINAL HIGH-LEVEL PLAN

14.1 DIRECTOR NAVIGATION BAR - FINAL AND APPROVED

All 13 options, their order and main purposes are final. The retained list is below. Detailed sub-options, internal screens and workflows remain pending.

| क्रम | Navigation Option | इसमें शामिल Functions |
| --- | --- | --- |
| 1 | Dashboard | पूरे स्कूल का Overview |
| 2 | Students | Student Records और Student Management |
| 3 | Teachers & Staff | Teacher और Staff Management |
| 4 | Admissions | New Admissions और Registration |
| 5 | Classes & Sections | Class और Section Management |
| 6 | Academic Management | Attendance, Homework, Assignments, Exams और Results |
| 7 | Fees & Finance | Fees, Payments, Receipts और Financial Management |
| 8 | Reports & Analytics | Academic, Financial और Administrative Reports |
| 9 | Announcements | School Notices और Announcements |
| 10 | Approvals | महत्वपूर्ण Administrative Approvals |
| 11 | User Management | User Accounts और Account Management |
| 12 | Activity Logs | Administrator और Teachers की Activities |
| 13 | School Settings | School की आवश्यक Settings |

14.2 DIRECTOR TOP BAR - FINAL AND APPROVED

- School Logo and Name

- Search

- Notifications

- Director Profile

- Account Settings

- Logout

14.3 DIRECTOR DASHBOARD - SECTIONS A-I APPROVED (9/9)

All nine dashboard sections and their high-level functions are approved. Detailed approved specifications are consolidated in Section 18. Visual layouts, detailed workflows and technical implementation remain pending.

A - Welcome Section (Approved)

B - School Overview (Approved)

C - Today's Attendance (Approved)

D - Academic Overview (Approved)

E - Fees & Finance Overview (Approved)

F - Pending Approvals (Approved)

G - Recent Activities (Approved)

H - Announcements & Notifications (Approved)

I - Quick Actions (Approved)

15. CURRENT PROJECT STATUS

This status reflects the verified Version 1.1 source and subsequent approved planning decisions. The project remains in Planning & System Design; no coding or deployment is claimed.

Completed / Decided

- Project vision, two-product structure, shared backend, technology stack and modular-monolith architecture.

- Account structure: exactly one Director, exactly one Administrator and multiple individual Teacher accounts; Teacher access is limited to assigned classes and sections.

- Director high-level planning: 13-option Navigation Bar, Top Bar and Dashboard Sections A-I approved.

- Administrator functional framework Parts A-G approved, including subgroup names and boundaries in Sections 19-20.

- B4 removed only from Administrator groups; Teacher assignment functions remain.

Pending / To Be Designed

- Administrator Functional Gap Audit of User & Account Management, Announcements & Notifications Management, and Activity Logs & Administrative Audit. These are candidates only, not confirmed missing subsections.

Administrator Navigation Options 1-6 are approved. Options 7-13 remain pending approval. Administrator Dashboard A-J approval status is recorded from the later project planning record; detailed A-E content is supported by retrieved decisions, while detailed F-J source text remains to be confirmed.

- Detailed module screens, forms, fields, actions, validation, search/filter behaviour and workflows.

- Action-level permission matrix, including Director inheritance, Director-specific permissions and Teacher restrictions.

- Database schema, APIs and technical implementation details.

Not Yet Started

- Backend, administrative website and mobile application development.

- Database implementation, integration, functional/security testing, deployment and maintenance.

16. NEXT DEVELOPMENT STEP

Recommended sequence for remaining Administrator planning and project work:

1. Complete the Administrator Functional Gap Audit for the three candidate areas; do not treat them as approved subsections.

2. Decide whether Parts A, E, F or G cover them. Approve Part H only if a distinct responsibility is confirmed.

3. Finalize the Administrator Navigation Bar, Top Bar and Dashboard.

4. Define detailed module workflows, screens, forms, fields, actions, validations and record ownership.

5. Complete the Director-Administrator-Teacher action-level permission matrix. Director inherits all Administrator permissions plus Director-specific functions; Teachers remain limited by assigned classes and sections.

6. Design the database schema, backend APIs and security implementation.

7. Proceed to development, integration, testing and deployment after planning is complete.

17. FINAL PROJECT DEFINITION

हम एक Integrated Smart School Administrative System विकसित कर रहे हैं, जिसमें एक Administrative Website और एक Parent-Student Mobile Application होगी।

दोनों products एक shared, secure और centralized backend ecosystem तथा PostgreSQL database के माध्यम से काम करेंगे।

Administrative Website पर Director को Administrator के सभी Functions और Director-Specific Functions मिलेंगे; Administrator Principal-, Accountant- और DEO-related daily responsibilities संभालेगा; और Teachers के individual accounts assigned classes और sections के अनुसार सीमित होंगे। Parents और Students को Mobile Application के माध्यम से school-related information और सुविधाएँ मिलेंगी।

System का architecture modular, secure, maintainable और future expansion के लिए तैयार रखा जाएगा।

Core Project Principle:

TWO PRODUCTS
ONE SHARED BACKEND ECOSYSTEM
ONE CENTRALIZED DATABASE ARCHITECTURE
ROLE-BASED ACCESS CONTROL
SEPARATE USER EXPERIENCES
REAL-TIME DATA SYNCHRONIZATION
FUTURE-READY DEVELOPMENT

18. DIRECTOR PLANNING - APPROVED DASHBOARD DETAILS

The Director Role Structure, Navigation Bar and Top Bar are finalized at the planning level. Dashboard Sections A-I are approved. Approval covers the stated structure and functions; detailed screens, visual layouts, internal workflows and action-level permission mapping remain pending.

18.1 SECTION A - WELCOME SECTION (APPROVED)

- Welcome message: “Welcome, Director!”

- School Name and Current Academic Session are displayed.

- Current Date and Day update automatically.

- Notification Icon opens the Notifications Panel.

- Notifications Panel includes New Notifications, Unread Notifications, Recent Notifications and View All Notifications. Selecting an item opens the relevant information or module.

18.2 SECTION B - SCHOOL OVERVIEW (APPROVED)

Four clickable information cards are approved. Counts are based on active records for the current academic session and update from the centralized database. Classes and Sections are reported separately, not added into one misleading total.

| Card | Information |
| --- | --- |
| Total Students | स्कूल में कुल विद्यार्थियों की संख्या |
| Total Teachers | स्कूल में कुल Teachers की संख्या |
| Total Staff | गैर-शिक्षक कर्मचारियों की संख्या |
| Total Classes & Sections | Classes and Sections are counted and shown separately; do not add them into one combined number. |

- Total Students opens Students with the relevant view.

- Total Teachers counts active teaching personnel and opens Teachers & Staff with the Teachers filter applied.

- Total Staff counts active non-teaching personnel and opens Teachers & Staff with the Non-teaching Staff filter applied.

- Total Classes & Sections opens Classes & Sections and displays separate class and section counts.

- Zero records display 0; loading displays a loading indicator; a data error displays an error and Retry option. Stale or estimated counts are not presented as current values.

18.3 SECTION C - TODAY'S ATTENDANCE (APPROVED)

Attendance is shown for each Class and each Section separately, rather than as one combined school number. Each class/section view includes Total Students, Present Students, Absent Students and Attendance Percentage, with an individual Donut Chart.

Illustrative class/section values retained from the source document:

| Class | Section | Total Students | Present | Absent | Attendance % |
| --- | --- | --- | --- | --- | --- |
| Pre-Nursery | A | 30 | 27 | 3 | 90% |
| Pre-Nursery | B | 28 | 25 | 3 | 89.3% |
| Nursery | A | 35 | 32 | 3 | 91.4% |
| Class 1 | A | 40 | 36 | 4 | 90% |

18.4 SECTION D - ACADEMIC OVERVIEW (APPROVED)

The final Section D contains three cards. Active Assignments was removed from the Director Dashboard. Assignment functions remain available to Teachers under the system role model.

| Card | Information |
| --- | --- |
| Classwork & Homework Records | Daily records uploaded by Class Teachers, organized by date, class/section and teacher; historical records can be viewed. Attendance remains in its separate module. |
| Upcoming Examinations | Upcoming exams, class-wise schedules, subject-wise timetable and schedule status. Director and Administrator may create, edit/update and publish the schedule. |
| Recently Published Results | Examination name, class/section, publication date, total students and published/pending status. |

- Classwork & Homework Records: Class Teachers upload daily records; the Director can view current and historical entries by date, Class/Section and Teacher. Attendance remains in its separate module.

- Upcoming Examinations: shows upcoming examinations, class-wise schedules, subject-wise timetables and schedule status. Director and Administrator may create, edit/update and publish examination schedules.

- Recently Published Results: shows Examination Name, Class/Section, Publication Date, Total Students and Published/Pending Status.

18.5 SECTION E - FEES & FINANCE OVERVIEW (APPROVED)

- Total Fees Collected - total fees received to date.

- Pending Fees - fees that remain unpaid.

- Overdue Fees - fees still unpaid after their due date.

- Recent Fee Transactions - recent payments and related information.

- Each card opens the related detailed information or reports. Dashboard-card approval does not independently settle every detailed fee-operation permission; the action-level matrix remains pending.

18.6 SECTION F - PENDING APPROVALS (APPROVED)

- Request categories: Admission Approval; Fee Concession; Fee Refund; Expense Approval; Teacher/Staff Leave Approval; Other Administrative Requests.

- Each request shows Request ID, Request Type, Requested By, Request Date, Brief Details and Current Status.

- The Director reviews request details and may Approve or Reject. Detailed approval workflow and action-level permissions remain pending.

18.7 SECTION G - RECENT ACTIVITIES (APPROVED)

- Shows recent activities by the Administrator and Teachers.

- Activity categories: Student; Teacher; Attendance; Academic; Examination; Result; Fees; Administrative.

- Each item includes Activity Description, Performed By, Date and Time, and Class/Section where applicable.

18.8 SECTION H - ANNOUNCEMENTS & NOTIFICATIONS (APPROVED)

- School Announcements include School Notices, Important Instructions, Events and Programs, and Holiday Announcements.

- System Notifications include New Admission Requests, Pending Approvals, Examination Schedule Updates, Result Publication Notifications, Fee-related Notifications and Important Administrative Updates.

- Notification details include Title, Description, Date & Time, Sent By and Read/Unread Status.

- The Director may create, edit and publish School Announcements and may view Notifications and Announcements.

18.9 SECTION I - QUICK ACTIONS (APPROVED)

- Add New Student

- Add New Teacher / Staff

- View Attendance

- Manage Examination Schedule

- Publish Examination Results

- View Fee Reports

- Review Pending Approvals

- Create Announcement

- View Recent Activities

- Open Student Records

All ten actions are direct Dashboard shortcuts to their related module or function.

19. ADMINISTRATOR FUNCTIONAL FRAMEWORK - APPROVED PARTS A-G

The following approved framework records every subgroup name and its agreed high-level scope. Approval is for the functional groups and the explicit boundaries below. It does not finalize detailed screens, fields, buttons, workflows, permissions or technical implementation.

19.1 PART A - SCHOOL ADMINISTRATION (PRINCIPAL FUNCTIONS) - APPROVED

A1 - General School Administration

Scope: general day-to-day school administration.

A2 - Student Management

Scope: student management responsibilities within the Administrator role.

A3 - Teacher & Staff Management

Scope: teacher and staff management responsibilities; workload, attendance, duties and activity records are organized under Part E.

A4 - Admissions Management

Scope: admissions management.

A5 - School Activities & Operations

Scope: operational coordination and execution of school activities. Calendar dates and holiday configuration belong to G3.

A6 - Administrative Requests

Scope: administrative requests. Detailed request types, approval routing and action permissions remain for workflow design.

19.2 PART B - ACADEMIC MANAGEMENT - APPROVED

B1 - Student Attendance Management

Scope: attendance management and its records. G4 sets school-wide attendance policy; B1 uses that policy and retains attendance operations.

B2 - Digital Class Register

Scope: digital class register responsibilities. The Director Dashboard displays Classwork & Homework Records; the exact register workflow remains pending.

B3 - Homework Management

Scope: homework management.

B5 - Examination Management

Scope: examination management. G4 configures school-wide policies; examination operations and schedule management remain with the relevant module.

B6 - Results Management

Scope: examination results management.

B7 - Academic Records & Performance

Scope: academic records and performance within the academic module; Part F handles only cross-module consolidated analysis.

B4 - Assignment Management is intentionally absent from the Administrator group list. This removal applies only to a separate Administrator functional group. Teacher assignment functions - including issuing and checking assignments - remain in the system.

19.3 PART C - FEES & FINANCE MANAGEMENT - APPROVED

C1 - Fee Structure Management

Scope: fee structure management. G4 may configure school-wide fee policy parameters, but C1 remains the module for fee-structure operations and uses the authoritative policy configuration.

C2 - Student Fee Management

Scope: student fee management.

C3 - Fee Collection & Payments

Scope: fee collection and payment records.

C4 - Receipts Management

Scope: receipts management.

C5 - Pending & Overdue Fees

Scope: pending and overdue fee tracking.

C6 - Fee Concession & Refund

Scope: fee concession and refund responsibilities.

C7 - Expenses Management

Scope: school expense management.

C8 - Financial Reports

Scope: module-level financial reports. Part F combines information across modules only when a consolidated view is needed.

19.4 PART D - STUDENT & ADMINISTRATIVE DATA MANAGEMENT (DEO FUNCTIONS) - APPROVED

D1 - Student Data Entry

Scope: student data entry.

D2 - Student Records Management

Scope: student record management.

D3 - Class & Section Allocation Records

Scope: student class/section allocation and promotion records. G2 configures academic sessions but does not carry out student allocation or promotion.

D4 - Academic Data Entry

Scope: academic data entry.

D5 - School Records Management

Scope: school records management.

D6 - Administrative Data Updates

Scope: administrative data updates.

D7 - Data Verification & Correction

Scope: data verification and correction. F3 may identify incomplete records or inconsistencies, but correction remains in the responsible module.

19.5 PART E - STAFF & OPERATIONAL MANAGEMENT - APPROVED

E1 - Teacher Workload & Responsibility Management

Scope: teacher workload and responsibilities. Teacher class/subject assignment information coordinates with Teachers & Staff and Classes & Sections.

E2 - Staff Attendance & Leave Management

Scope: staff attendance and leave management.

E3 - Staff Duty & Task Management

Scope: staff duty and task management.

E4 - Timetable & Duty Coordination

Scope: timetable and staff duty coordination. A centralized Timetable Management arrangement owns timetable/class schedule data; Staff Management handles related staff coordination.

E5 - Staff Performance & Activity Records

Scope: staff performance and activity records. Activity records remain in Activity Logs; performance-related reports connect to Reports & Analytics.

E6 - Staff Communication

Scope: staff messages and instructions. G5 manages system preferences only; it does not send staff communications.

Approved E1/E4/E5 boundary: each function has one primary module or system of record. Other modules may use its data as needed without keeping competing copies.

19.6 PART F - CONSOLIDATED REPORTING & CROSS-MODULE MONITORING - APPROVED

F1 - Consolidated School Reports

Combines information from multiple existing modules into a single report, such as an overall school status, consolidated student/academic or school operations summary.

F2 - Cross-Module Analysis & Comparison

Compares information across modules or academic sessions to identify trends, relationships and significant school-level changes. It analyzes data; it does not edit the underlying records.

F3 - Exception & Incomplete-Record Monitoring

Identifies missing attendance, class-register entries, incomplete student/staff records, incomplete examination results, pending administrative workflows and cross-module inconsistencies. It flags and displays issues only; correction, publishing and approvals remain with their owning modules.

F4 - Scheduled & Automated Consolidated Reports

Schedules selected consolidated reports for daily, weekly, monthly, selected-date or academic-session-end delivery; retains generated-report history and notifies authorized users. Viewing/downloading and distribution remain access-controlled.

Shared reporting capabilities - not separate Administrator responsibility groups: date/session and class/section filters; search and sorting; PDF/Excel export; printing; report history; and permission-based access control. Individual modules keep their own records and module-specific reports. Part F does not create another data-entry, editing or record-maintenance location.

19.7 PART G - SCHOOL SETTINGS & SYSTEM CONFIGURATION - APPROVED

G1 - School Profile & Institutional Information

Maintains school name, logo, address, official contact and identification information. Central institutional profile configuration is separate from A1 daily school administration.

G2 - Academic Session Configuration

Creates sessions; sets start/end dates and the current session; closes or archives previous sessions; and maintains session-level system configuration. Student records, class/section allocation and promotion remain in A2/D3.

G3 - School Calendar & Holiday Configuration

Configures academic calendar dates, school/public holidays, important academic dates, examination-date coordination, events and important dates. A5 handles operational arrangements and execution of activities.

G4 - School Rules & Policy Configuration

Configures school-wide attendance, late-arrival/leave, promotion, grading, examination, fee and other operational policy parameters. Each policy has one authoritative configuration; relevant modules use it instead of maintaining duplicate or competing settings.

G5 - System Preferences & Configuration

Configures date/time format, language, default notification preferences and school-specific application preferences. E6 remains responsible for staff communication.

G6 - Backup & Data Management Oversight

Monitors backup status/history/last backup, backup or recovery alerts and archiving status, and submits an authorized recovery request when needed. The shared backend service executes backup/recovery. The Administrator does not run infrastructure backups manually or receive unrestricted restore/delete controls.

20. FINAL CONSISTENCY AND DUPLICATION AUDIT

The approved scopes below were checked against existing Administrator modules and the shared-backend architecture. No direct functional duplication remains within Parts A-G under these boundaries.

- B4: excluded only from the Administrator functional groups. Teacher assignment creation/review functions remain.

- E1: workload/responsibility information coordinates with Teachers & Staff and Classes & Sections.

- E4: centralized Timetable Management owns timetable/class schedule data; Staff Management handles staff coordination.

- E5: activity records belong in Activity Logs; performance reporting connects to Reports & Analytics.

- F1-F4: cross-module consolidation, comparison, exception monitoring and scheduling only. B7, C8 and other owner modules retain records, module-specific reports and corrections. Shared export/filter/search/print/history/access features are not duplicate responsibilities.

- G2 vs A2/D3: G2 creates and activates academic sessions; A2/D3 manage student records, allocation and promotion.

- G3 vs A5: G3 configures calendar dates and holidays; A5 handles the school activity itself.

- G4 vs B1/B5/C1 and A2/D3: G4 sets policy parameters at one authoritative source; operating modules apply those rules and retain their normal responsibilities.

- G5 vs E6: G5 sets application/system preferences; E6 communicates messages and instructions to staff.

- G6 vs shared Security, Backup & Recovery architecture: G6 is school-side monitoring and authorized request submission; backend infrastructure performs backup and recovery.

- G1 vs A1: G1 maintains institutional profile configuration; A1 handles daily general administration.

20.1 ADMINISTRATOR NAVIGATION OPTION 6 DUPLICATION REVIEW

Option 6 was Proposed / Approval Pending in Version 1.4 and is Approved in the post-Version-1.4 decision record.

- At responsibility-group level, Option 6 A-F correspond to B1-B3 and B5-B7. This is an exact scope match to the approved Administrator framework; it becomes operational duplication only if separate records or workflows are created.

- The Academic Overview items and its Quick Actions are summaries or shortcuts to the owning modules. They are not additional record owners or separate operations.

- Potential overlaps to resolve in detailed design: Digital Class Register versus Homework Management; examination schedules versus the regular centralized class timetable; Results Management versus Academic Records & Performance; student profile records versus student academic records; and module exception monitoring versus Part F cross-module monitoring.

- The Director Dashboard has permitted cross-role matches: Section C attendance; Section D Classwork & Homework Records, Upcoming Examinations and Recently Published Results; and Section I shortcuts. These Director matches are not Administrator self-duplication.

The later project planning record reports Administrator Dashboard A-J as approved. Version 1.4 did not contain that later approval, so detailed F-J fields must be confirmed before implementation; Part A-G names must not be used as an automatic substitute for Dashboard detail.

21. VERSION HISTORY, CURRENT ADMINISTRATOR STATUS AND NEXT STEPS

Version History and Document Basis

- Version 1.1 is the verified source document, last updated 12 November 2026.

- Version 1.2 was not available as a verified completed DOCX in the supplied project files or examined project history. This document does not claim that a Version 1.2 file was completed.

- Version 1.3, dated 14 November 2026, preserves the verified Version 1.1 decisions and the approved planning record through Administrator Part G.

- Version 1.4, dated 14 November 2026, records approved Administrator Navigation Options 1-5, the approved centralized Timetable Management priority and scope, and the Option 6 proposal status and duplication review.
- Version 1.5, dated 5 December 2026, records the later approval of Option 6 and the reported approval status of Administrator Dashboard A-J, adds the Producer Phase completion plan, and distinguishes supported detail from unresolved source evidence.

Administrator Functional Status

Approved / Final: Administrator functional framework Parts A-G; Section F consolidated-reporting boundaries; Section G configuration/oversight boundaries; B4 removal from Administrator-only groups with Teacher assignment functions retained; Administrator Navigation Options 1-5; centralized Timetable Management as an important component.

Pending: Administrator Functional Gap Audit; confirmation whether any distinct Part H is required; approval of Options 7-13; Administrator Top Bar detail; detailed F-J Dashboard source text; action-level permissions; detailed module workflows; database and technical design; implementation, testing and deployment.

Candidate gap-audit areas - not approved new subsections

- User & Account Management: verify whether account creation, activation, deactivation, reset and lifecycle functions are fully covered.

- Announcements & Notifications Management: verify school-wide notices and Parent/Student publication permissions in addition to E6 staff communication.

- Activity Logs & Administrative Audit: verify what the Administrator may view and how logs relate to E5 records, F3 monitoring and shared backend audit logs.

- These areas may already be covered by existing A, E, F or G functions. They are not confirmed gaps, and no Part H has been approved. Decide after the audit.

1. Complete the Administrator Functional Gap Audit and resolve whether Parts A-G cover all Administrator responsibilities.

2. Review and approve or revise Navigation Option 6 after confirming the record-ownership boundaries in Section 22.4.

3. Finalize the remaining Administrator navigation decisions and Top Bar; record the Administrator Dashboard sections when they are decided.

4. Define module workflows, screens, forms, fields, actions, validations and record ownership.

5. Complete the Director-Administrator-Teacher action-level permission matrix.

6. Design the database schema, backend APIs and security implementation.

7. Proceed to development, integration, testing and deployment after planning is complete.

Next Steps

22. ADMINISTRATOR NAVIGATION AND CENTRAL TIMETABLE MANAGEMENT - LATEST PLANNING RECORD

This section records approved Administrator navigation decisions separately from the unapproved Option 6 proposal. Approved structures retain their stated boundaries; detailed screens, workflows, permissions and technical implementation remain pending.

22.1 ADMINISTRATOR NAVIGATION OPTIONS 1-5 - APPROVED

- Option 1 - Dashboard: Approved.

- Option 2 - Students: Approved.

- Option 3 - Teachers & Staff: Approved.

- Option 4 - Admissions: Approved.

- Option 5 - Classes & Sections: Approved. The detailed high-level scope follows.

Option 5 - Classes & Sections Overview

Purpose: centrally manage the class-section structure and session-specific class, section and allocation records.

- Overview: Total Classes; Total Sections; Active Academic Session; Classes Without Sections; Sections Without Assigned Class Teacher. A class list shows each class with its sections, class teacher and student count.

A - Class Management

- View All Classes; Add New Class; Edit Class Details; Update Class Status; View Class Details; Set Class Order.

- Each class has a unique Class ID.

B - Section Management

- Add Section to a Class; Edit Section Details; View Sections; Rename Section; Activate/Deactivate Section; View Students in a Section.

C - Class Teacher Assignment

- Assign Class Teacher; Change Class Teacher; View Assigned Class Teacher; View Unassigned Classes; Maintain Assignment History.

- One class-section has one designated Class Teacher at a time; previous assignments remain in history.

D - Subject & Teacher Allocation

- Assign Subject to Class; Assign Subject Teacher; View Class-wise Subject List; View Subject-wise Teacher List; Change Teacher Allocation; View Unassigned Subjects.

- Classes & Sections maintains the allocation record; workload and responsibility management remains coordinated with Teachers & Staff E1.

E - Student Class & Section Allocation

- View Students by Class; View Students by Section; Transfer Student Between Sections; Promote Students to Next Class; View Previous Class/Section; Maintain Promotion History.

- The official student profile remains in Students; this option manages class-section allocation and promotion.

F - Class & Section History

- Previous Academic Session Records; Previous Class Structure; Section Changes; Class Teacher Assignment History; Student Promotion History; Historical Allocation Reports.

Option 5 Search & Filters

- Academic Session; Class; Section; Class Teacher; Subject; Subject Teacher; Student Name / Student ID; Active / Inactive Status.

Option 5 Module Boundaries

- Class & Section Structure - Classes & Sections.

- Student Personal Records - Students; Student Admission - Admissions.

- Student Class/Section Allocation - Classes & Sections.

- Teacher Personal Records - Teachers & Staff; Teacher Workload - Teachers & Staff E1.

- Teacher-Class Assignment - coordinated between Classes & Sections and Teachers & Staff.

- Academic Session Creation - School Settings G2.

- Timetable/Class Schedule - centralized Timetable Management.

Duplicate prevention: within one academic session, duplicate class or section records are not created; records from prior sessions remain distinct.

Option 5 Quick Actions

- Add New Class; Add New Section; Assign Class Teacher; Assign Subject Teacher; View Class-wise Students; Transfer Student; Promote Students; View Class & Section Reports.

22.2 CENTRALIZED TIMETABLE MANAGEMENT - APPROVED

Timetable Management is an important centralized management component and will receive adequate priority and detailed planning. One centralized arrangement owns timetable data so that other modules use it without maintaining duplicate timetable copies. Classes & Sections, Teachers & Staff and Academic Management coordinate with or use the centralized timetable.

Approved planning scope

- Class-wise and Section-wise Timetable.

- Subject-wise and Teacher-wise Timetable.

- Periods, Timings and Break Management.

- Teacher and Classroom Allocation.

- Timetable Creation, Editing and Publishing.

- Teacher Substitution and Temporary Timetable Changes.

- Timetable Conflict Detection.

- Timetable History and Academic Session-wise Records.

Detailed workflows, screens, permissions and technical design remain pending.

22.3 NAVIGATION OPTION 6 - ACADEMIC MANAGEMENT - APPROVED IN POST-VERSION-1.4 DECISION RECORD

The following structure was proposed after Options 1-5 and was approved in the later project decision record. The approval confirms the navigation entry point and its seven areas; it does not create duplicate records or override the detailed boundaries below.

Main Page - Academic Overview

- Today's Student Attendance; Digital Class Register Status; Homework Overview; Upcoming Examinations; Examination Results; Academic Performance Summary; Timetable Overview.

A - Student Attendance Management

- View Class-wise Attendance; View Section-wise Attendance; View Student-wise Attendance; Daily Attendance Records; Attendance Correction; Attendance Submission Status; Late Arrival and Leave Records; Attendance Reports.

- Unsubmitted attendance is not treated as Absent. Attendance policies are controlled by School Settings.

B - Digital Class Register

- View Daily Class Register; View Class-wise Records; View Section-wise Records; View Subject-wise Records; View Teacher-wise Records; View Historical Records; Check Missing Class Register Entries.

- Class Teachers' daily classwork and homework records may be viewed here; the exact register workflow remains pending.

C - Homework Management

- View All Homework; View Class-wise Homework; View Section-wise Homework; View Subject-wise Homework; View Teacher-wise Homework; View Homework Submission Status; View Overdue Homework; Homework History.

- Teachers issue homework for their assigned classes and subjects; the Administrator manages and monitors it.

D - Examination Management

- Create Examination; Manage Examination Details; Examination Types; Examination Schedule; Class-wise Examination Schedule; Subject-wise Examination Schedule; Examination Date and Time; Edit/Update Examination Schedule; Publish Examination Schedule; Examination History.

- The proposal gives Director and Administrator equal rights to create, edit, update and publish examination schedules. Published schedules may be changed and their history retained.

E - Results Management

- Enter Examination Results; Manage Student Marks; Class-wise Results; Subject-wise Results; Student-wise Results; Verify Results; Publish Results; Update Published Results (authorized workflow); Result History; Report Card Management.

- Only verified and authorized results are published.

F - Academic Records & Performance

- Student Academic Records; Class-wise Academic Performance; Subject-wise Academic Performance; Examination-wise Performance; Academic Progress History; Performance Comparison; Academic Record Verification.

- Detailed cross-module consolidated analysis remains in Reports & Analytics.

G - Timetable Management

Important centralized component: Option 6 proposes a major entry point to centralized Timetable Management. Underlying timetable data and management remain with the central arrangement.

- Class-wise Timetable; Section-wise Timetable; Subject-wise Timetable; Teacher-wise Timetable.

- Period and Timing Management; Break Management; Classroom Allocation; Teacher Allocation.

- Timetable Creation and Editing; Timetable Publishing; Temporary Timetable Changes; Teacher Substitution; Timetable Conflict Detection; Timetable History.

- Coordinate with Teachers & Staff workload and Classes & Sections structure.

Option 6 Search & Filters

- Academic Session; Class; Section; Subject; Teacher; Student; Date Range; Examination; Record Status.

Option 6 Quick Actions

- View Today's Attendance; Manage Attendance; Open Digital Class Register; View Homework; Create Examination; Manage Examination Schedule; Enter Examination Results; Publish Results; Open Timetable Management; View Academic Performance.

Option 6 Proposed Module Boundaries

- Student records - Students.

- Class/Section structure - Classes & Sections.

- Student attendance - Academic Management B1.

- Digital Class Register - Academic Management B2.

- Homework - Academic Management B3.

- Examination & Results - Academic Management B5/B6.

- Timetable data - centralized Timetable Management.

- Teacher workload - Teachers & Staff E1.

- School-wide academic policies - School Settings G4.

- Consolidated reports - Reports & Analytics / Administrator Part F.

Assignment Management: no separate Administrator Assignment Management group is proposed. Teacher assignment issuing and checking functions remain; the approved B4 boundary continues to apply.

22.4 OPTION 6 DUPLICATION AUDIT AND CROSS-ROLE MATCHES

Exact Administrator responsibility-level matches

- Option 6 A Student Attendance Management maps to approved B1.

- Option 6 B Digital Class Register maps to approved B2.

- Option 6 C Homework Management maps to approved B3.

- Option 6 D Examination Management maps to approved B5.

- Option 6 E Results Management maps to approved B6.

- Option 6 F Academic Records & Performance maps to approved B7.

- These six matches repeat an approved responsibility group by name and scope. They are valid if Navigation Option 6 routes into those existing functions; separate records or independent workflows would create duplication.

Legitimate summaries and shortcuts

The Academic Overview items summarize or open their owning modules. All ten Quick Actions point to the related function. They do not create additional data owners or operations.

Potential overlap boundaries

- Digital Class Register and Homework Management both mention homework records. Keep one homework record owner; the register can display or link to the homework record.

- Examination schedules and the regular class timetable both use dates, times and subjects. Keep examination scheduling in B5 and regular timetable data in centralized Timetable Management; avoid two competing schedules.

- Results Management B6 is the source for marks and published results; Academic Records & Performance B7 may analyze those results without a second entry/publication path.

- Student profile/personal records remain in Students; student academic records remain in B7.

- Part F monitors and consolidates across modules; correction, publishing and module-specific reporting stay with the owning module.

Director Dashboard matches - separately reported

- Attendance in Option 6 matches Director Dashboard Section C; the Director sees the class/section summary while Administrator B1 owns attendance operations.

- Class register/homework matches Director Dashboard Section D Classwork & Homework Records; that card is a view of current and historical records.

- Exam schedules match Director Dashboard Section D Upcoming Examinations. The approved Director specification gives Director and Administrator shared schedule create/edit/update/publish rights.

- Results match Director Dashboard Section D Recently Published Results; the Director card summarizes publication details while B6 owns results operations.

- Timetable is only a partial match to subject-wise examination timetable information shown with Director Dashboard Section D; it does not replace the central regular timetable.

- Director Dashboard Quick Actions in Section I are permitted cross-role shortcuts and are not Administrator self-duplication.

Dashboard specification status

The later project planning record reports Administrator Dashboard A-J as approved. Retrieved detailed evidence supports Sections A-E and the high-level A-J approval status, but the detailed source text for Sections F-J was not available in the accessible conversation extract. This document therefore preserves the approval status without inventing unsupported F-J fields, workflows or school-specific policies.

End of Version 1.4 historical content; Version 1.5 additions continue below

# 23. VERSION 1.5 CHANGE LOG AND DECISION RECONCILIATION

Version 1.5 is a new consolidated Producer Phase master document. Version 1.1, Version 1.3 and Version 1.4 remain historical records. This version updates the current status only where a later decision is explicitly recorded or where the material is clearly labeled as a recommendation.

| Change | Evidence status | Current treatment |
| --- | --- | --- |
| Option 6 - Academic Management | Later project decision explicitly says approved | Approved navigation entry point; no parallel record owners |
| Administrator Dashboard A-J | Later planning summary reports approval; A-E detail retrieved | Approval status recorded; F-J detail pending confirmation |
| Options 7-13 | Option 7 proposal exists; no approval found | Pending; recommendations are not approvals |
| Administrator Top Bar | No explicit approval found | Recommended design proposal |
| Teacher interface | Role and core functions approved; interface detail not approved | Recommended design proposal |
| Technical and readiness design | Not previously approved at action level | Development-ready proposal pending sign-off |

Historical status rule: statements in earlier versions that called Option 6 pending describe the state at the time of Version 1.4. The current status is updated only in this version and in the decision register; the historical version record is not erased.

# 24. PRODUCER PHASE DOCUMENTATION COMPLETION ASSESSMENT

The Producer Phase means planning and system design, not coding, deployment or live operations. Based on the retrieved documents and decisions, the documentation is substantially expanded but not 100% complete because several approvals and source details remain unresolved.

| Area | Current status | Assessment |
| --- | --- | --- |
| Foundation, architecture and technology | Finalized | Complete at planning level |
| Director role, navigation, Top Bar and Dashboard A-I | Approved high-level plan | Complete at supported planning level |
| Administrator Parts A-G | Approved | Complete at high-level scope and boundaries |
| Administrator Navigation Options 1-6 | Approved | Complete at supported navigation level |
| Administrator Navigation Options 7-13 | Not approved | Pending |
| Administrator Dashboard A-J | Approval status recorded; A-E detail supported | Partially complete; F-J evidence pending |
| Administrator Top Bar | No explicit approval | Proposal only |
| Teacher interface | Core role approved; interface detail pending | Proposal only |
| Detailed workflows, permissions and technical design | Documented as proposed | Pending approval and implementation review |
| Development, integration, testing and deployment | Not started in this planning record | Outside completed documentation |

Documentation-completion assessment: approximately 65% of the Producer Phase planning scope is documented at a usable level. This is an evidence-based estimate, not a measured software metric. It must not be read as development progress.

# 25. ADMINISTRATOR NAVIGATION STATUS AFTER OPTION 6

| No. | Navigation option | Status | Ownership rule |
| --- | --- | --- | --- |
| 1 | Dashboard | Approved | Summary and shortcuts only; source modules retain records |
| 2 | Students | Approved | Official student profile and student records |
| 3 | Teachers & Staff | Approved | Teacher/staff records and staff coordination |
| 4 | Admissions | Approved | Application lifecycle until approved conversion |
| 5 | Classes & Sections | Approved | Class, section, allocation and promotion records |
| 6 | Academic Management | Approved after Version 1.4 | Routes to Part B and central timetable; no duplicate store |
| 7 | Fees & Finance | Pending approval | Recommendation based on approved Part C |
| 8 | Reports & Analytics | Pending approval | Recommendation based on approved Part F and module reports |
| 9 | Announcements | Pending approval | Recommendation; distinguish publication from staff communication |
| 10 | Approvals | Pending approval | Recommendation; workflow ownership requires permission decision |
| 11 | User Management | Pending approval | Gap-audit candidate; do not assume a new role structure |
| 12 | Activity Logs | Pending approval | Gap-audit candidate; shared audit logs remain technical source |
| 13 | School Settings | Pending approval | Recommendation based on approved Part G |

Options 7-13 may be designed further, but their proposed scope remains a recommendation until the user approves each option or approves a consolidated set. Option 6 approval does not automatically approve the remaining options.

# 26. ADMINISTRATOR TOP BAR - RECOMMENDED DESIGN PROPOSAL

No explicit Administrator Top Bar approval was found in the accessible decision record. The following is a recommended common pattern, aligned with the finalized Director Top Bar but adapted to the Administrator account. It is not a finalized decision.

| Component | Recommended behavior | Status |
| --- | --- | --- |
| School Logo and Name | Identify the active school context and link to the Administrator Dashboard | Proposed |
| Global Search | Search only records allowed by the Administrator permission scope | Proposed |
| Notifications | Show authorized system notifications, pending work and important updates | Proposed |
| Administrator Profile | Show current account identity and role | Proposed |
| Account Settings | Open permitted personal/session settings; school-wide settings remain in School Settings | Proposed |
| Logout | End the authenticated session and clear session state | Proposed |

Boundary: the Administrator must not manage the Director account or change Director-level access merely because both roles share a visual pattern. Exact action permissions remain pending.

# 27. ADMINISTRATOR DASHBOARD A-J RECONCILIATION

The later project planning record reports Sections A-J as approved. Retrieved conversation detail supports Sections A-E. Sections F-J are recorded here as approved status only until their original detailed decision text is available. This avoids treating a dashboard label as permission to invent fields, workflows or school policy.

| Section | Recorded scope | Evidence status | Duplication boundary |
| --- | --- | --- | --- |
| A | Welcome and Overview | Detailed approval retrieved | Display context and entry points; no new records |
| B | School Overview | Detailed approval retrieved | Counts come from active source records; classes and sections remain separate |
| C | Today's Attendance | Detailed approval retrieved | Student and staff attendance are displayed from B1/E2; no dashboard attendance database |
| D | Admissions Overview | Detailed approval retrieved; Conversion Summary included | Applications remain in Admissions; official student profile remains in Students |
| E | Academic Overview | Detailed approval retrieved | Cards link to B2, B5, B6 and B7; detailed analysis remains in Reports & Analytics |
| F | Approved Dashboard section; detailed label and fields not available in retrieved extract | Approval status recorded; detail pending | Do not infer fields from Part C or Director dashboard |
| G | Approved Dashboard section; detailed label and fields not available in retrieved extract | Approval status recorded; detail pending | Do not infer approval workflow or decision rights |
| H | Approved Dashboard section; detailed label and fields not available in retrieved extract | Approval status recorded; detail pending | Do not infer activity or notification ownership |
| I | Approved Dashboard section; detailed label and fields not available in retrieved extract | Approval status recorded; detail pending | Do not infer publication or communication rules |
| J | Approved Dashboard section; detailed label and fields not available in retrieved extract | Approval status recorded; detail pending | Do not infer quick actions or backend operations |

Supported A-E rules: Dashboard A is contextual; B displays current counts; C reads attendance records and preserves the rule that unsubmitted attendance is not automatically Absent; D keeps admission applications separate from official student profiles and includes Admission Conversion Summary; E keeps a small Academic Performance card while detailed analysis remains in Reports & Analytics. F-J require confirmation before implementation.

# 28. TEACHER INTERFACE - RECOMMENDED DESIGN PROPOSAL

Teachers have individual accounts and access only to assigned classes and sections. Their main working interface remains the Administrative Website. The following interface plan is a recommendation based on the approved role model, not a new approval.

## 28.1 Teacher Dashboard

- Assigned classes and sections with current academic session context.

- Today's attendance submission status for assigned classes.

- Recent class-register entries and missing-entry alerts for assigned classes.

- Homework and assignment items issued by the Teacher, with submission status where available.

- Upcoming examinations and assigned subject/class context.

- Recent academic record tasks and notices relevant to the Teacher.

## 28.2 Teacher Navigation

| Option | Recommended purpose | Status |
| --- | --- | --- |
| Dashboard | Assigned work overview | Proposed |
| My Classes & Sections | View assigned class and section context | Proposed |
| Attendance | Record and view attendance for assigned scope | Proposed |
| Class Register | Submit daily classwork and related entries | Proposed |
| Homework | Issue and monitor homework for assigned classes/subjects | Proposed |
| Assignments | Issue and check assignments; retained under Teacher role | Approved function, interface proposed |
| Academic Records | Enter permitted academic information | Proposed |
| Examinations | View relevant schedules and permitted tasks | Proposed |
| Announcements and Notifications | Read authorized notices and updates | Proposed |
| Profile and Settings | Personal account/session settings | Proposed |

## 28.3 Teacher workflow boundaries

- A Teacher may create or update records only for assigned classes, sections and subjects.

- The Teacher interface may display shared timetable data but must not create a competing timetable store.

- Assignment issuing and checking remain available to Teachers even though B4 is removed from Administrator functional groups.

- Teacher corrections, publication and approval actions must follow the final action-level permission matrix.

- Every create, update, correction and submission action must carry user, time, class/section and source context.

# 29. FUNCTIONAL GAP AUDIT

This audit separates confirmed functions from candidate gaps. A candidate gap is not a new approved module. The objective is to decide whether existing Parts A-G and shared backend services already cover the responsibility.

| Candidate area | Existing coverage | Audit finding | Decision needed |
| --- | --- | --- | --- |
| User & Account Management | Authentication, role model, individual accounts and security principles | Lifecycle actions are not detailed | Confirm create, activate, deactivate, reset, lock and audit ownership |
| Announcements & Notifications | Director announcements, E6 staff communication, shared notification service | Publication audiences and notification ownership need separation | Confirm Administrator publication scope and Parent/Student publication path |
| Activity Logs & Administrative Audit | E5 activity records, Part F exception monitoring and shared audit logs | Potentially overlapping views, not necessarily duplicate records | Define one audit-event source and role-specific views |
| Part H | Parts A-G already cover approved scope | No distinct missing responsibility demonstrated | Do not approve Part H unless audit proves a non-duplicative need |

Recommended result: keep these as gap-audit items, not new modules, until a concrete uncovered responsibility and its unique data ownership are identified.

# 30. DETAILED MODULE AND WORKFLOW SPECIFICATIONS

The following specifications are implementation-ready recommendations. They use the approved ownership boundaries and deliberately distinguish operational records from summaries, reports and shortcuts.

## 30.1 Shared workflow states

| Workflow family | Minimum states | Owner rule |
| --- | --- | --- |
| Draft and submission | Draft, Submitted, Returned, Corrected | The originating module owns the record |
| Review and verification | Pending Review, Verified, Correction Required | Reviewer access is permission-controlled |
| Approval | Pending, Approved, Rejected, Withdrawn | Approval owner is defined per workflow |
| Publication | Unpublished, Scheduled, Published, Superseded | Only authorized publishing action changes public status |
| Archive and history | Active, Closed, Archived | History is retained; archive does not erase audit history |

## 30.2 Cross-module workflow rules

- Admissions creates and owns the application; Students creates the official profile only after an approved conversion step.

- Classes & Sections owns class-section allocation and promotion records; Students remains the official personal profile owner.

- Academic Management routes to B1, B2, B3, B5, B6 and B7; it does not create parallel academic records.

- Centralized Timetable Management owns regular timetable data; E4, Classes & Sections, Teachers & Staff and Academic Management consume or coordinate with it.

- Fees & Finance owns fee transactions, receipts, concessions, refunds and module-level financial reports; dashboards only summarize.

- Reports & Analytics reads source records for consolidated analysis; it does not correct or republish source records.

- School Settings owns authoritative policy parameters; operating modules apply them without maintaining competing policy copies.

## 30.3 Required workflow details for each approved module

| Module | Create / capture | Review / change | Output / history |
| --- | --- | --- | --- |
| Students | Profile, identity and parent/contact data | Verification, correction and status changes | Current profile plus change history |
| Teachers & Staff | Personnel profile, role and assignments | Workload, leave, status and activity updates | Staff history and assignment history |
| Admissions | Application and documents | Verification, decision and conversion | Application history and linked student profile |
| Classes & Sections | Class, section and allocation records | Teacher allocation, transfer and promotion | Session-specific structure and history |
| Academic Management | Attendance, register, homework, exams, results | Correction, verification and publication | Module history and status records |
| Fees & Finance | Structure, payments, receipts, concessions, refunds, expenses | Verification, reconciliation and authorized approval | Transaction and financial report history |
| Reports & Analytics | Report definition and schedule | Filter, generate, export and access control | Generated-report history |
| Announcements | Notice content and audience | Review, schedule, publish and retire | Publication and delivery history |
| Approvals | Request and supporting details | Review, approve, reject or return | Decision history |
| Activity Logs | Audit events from source actions | Filter and view only | Immutable event history |
| School Settings | Institutional, session, calendar, policy and preference data | Authorized configuration change | Configuration history |

# 31. ROLE AND ACTION PERMISSION MATRIX

This is a recommended action-level baseline. It does not replace the final approval matrix. Director inheritance is an approved principle; exact exceptions and approval conflicts still require confirmation.

| Action | Director | Administrator | Teacher |
| --- | --- | --- | --- |
| View school-wide summaries | Allow | Allow | Assigned scope only |
| View student profiles | Allow | Allow | Assigned scope only |
| Create or update student profile | Allow | Allow | Not by default; pending decision |
| Manage admissions | Allow | Allow | No |
| Allocate class/section and promote | Allow | Allow | No |
| Manage teacher/staff records | Allow | Allow | No |
| Record student attendance | Allow | Allow | Assigned classes/sections only |
| Correct attendance | Allow | Allow with audit | Assigned scope; approval rule pending |
| Submit class register | View | View/monitor | Assigned classes/subjects |
| Issue homework | Allow where inherited | Manage/monitor | Assigned classes/subjects |
| Issue and check assignments | Inherited or view | No separate B4 group | Allow in assigned scope |
| Create/edit/publish examination schedule | Allow | Allow | View assigned scope |
| Enter/verify/publish results | Action-level decision pending | Action-level decision pending | Enter permitted assigned data; publish no |
| Manage fees and payments | Inherited or authorized | Operational owner | No |
| Approve concessions, refunds, expenses | Director-specific approval candidate | Request/process; final authority pending | No |
| View consolidated reports | Allow | Allow | Assigned scope only |
| Change school policies/settings | Allow | Authorized subset pending | No |
| Manage Director account/access | Self/authorized governance only | No | No |
| View activity/audit logs | Allow | Authorized view pending | Own actions or assigned view pending |

Permission implementation rule: hiding a button is never sufficient. Every protected action must be checked server-side against role, account status, school context, academic session, class/section/subject assignment and workflow state.

# 32. DATABASE CONCEPTUAL DESIGN

This is a conceptual design proposal for the shared PostgreSQL database. Exact columns, types, indexes and migrations remain technical design work.

| Entity group | Core entities | Ownership and relationship rule |
| --- | --- | --- |
| Identity | users, roles, user_roles, sessions, account_events | Authentication and account lifecycle; role grants are auditable |
| Institution | schools, school_profiles, academic_sessions, school_policies, school_preferences | One authoritative school/session/policy configuration |
| People | students, guardians, teachers, staff | Official personal records; do not duplicate profiles in modules |
| Structure | classes, sections, class_sections, subject_allocations, teacher_assignments | Session-specific class/section and assignment history |
| Admissions | admission_applications, application_documents, admission_events, student_conversions | Application remains distinct from official student profile |
| Academic | attendance_records, class_register_entries, homework, assignments, examinations, results, academic_records | One source per operational record; statuses and history retained |
| Timetable | timetable_periods, timetable_entries, substitutions, timetable_versions | Centralized timetable owner; consuming modules reference entries |
| Finance | fee_structures, student_fee_items, payments, receipts, concessions, refunds, expenses | Transactions and financial state belong to Fees & Finance |
| Communication | announcements, notifications, notification_recipients, delivery_events | Audience and delivery are separate from announcement content |
| Workflow | requests, approvals, approval_events | Generic workflow record links to owning module without copying source record |
| Audit | audit_events, change_sets, report_runs, backup_events | Append-oriented audit history; source action remains identifiable |

Key constraints: unique Student ID, Application ID, User ID and transaction references; session-aware uniqueness for class/section records; no duplicate active class teacher assignment per class-section; foreign-key links to source owners; immutable or append-only audit events; soft archival instead of destructive deletion where history is required.

# 33. API, SECURITY AND INTEGRATION REQUIREMENTS

## 33.1 API requirements

- Use versioned REST endpoints under a shared backend; keep resource ownership visible in endpoint naming and authorization policy.

- Return consistent success, validation, authorization, not-found, conflict and server-error response shapes.

- Support pagination, stable sorting, server-side filtering and explicit academic-session context for list endpoints.

- Use idempotency keys for payment, receipt, publication and other retry-sensitive operations.

- Use optimistic concurrency or version checks for published schedules, results, fee records and policy changes.

- Emit audit events for create, update, correction, approval, rejection, publication, archival and access-sensitive actions.

## 33.2 Security requirements

- Hash passwords with a current adaptive password hashing method; never store plaintext passwords.

- Use secure session handling, token expiry, revocation and rate limiting for login and sensitive actions.

- Enforce role and scope checks on the server for every protected endpoint.

- Protect student, guardian, staff, fee and academic data in transit and at rest according to deployment capabilities.

- Separate school context and academic-session context in authorization and queries.

- Log security events without storing secrets, passwords or unnecessary sensitive payloads.

- Use least privilege for application services, database users, storage and backup credentials.

## 33.3 Integration requirements

| Integration | Requirement | Status |
| --- | --- | --- |
| Administrative Website to backend | REST API, authenticated sessions, permission-aware data loading | Required proposal |
| Mobile application to backend | Same shared identity and source records; no direct database access | Required proposal |
| Notifications | Central notification service with recipient, read/unread and delivery state | Required proposal |
| File storage | Controlled document upload/download with ownership and access checks | Required proposal |
| Real-time updates | WebSockets only where the use case needs timely status refresh | Selected architecture; scope pending |
| Reports and exports | Permission-aware generated output with run history | Required proposal |
| Backup and recovery | Shared backend service with monitoring and authorized recovery request | Approved boundary; implementation pending |

# 34. VALIDATION, ERROR, AUDIT AND BACKUP REQUIREMENTS

## 34.1 Validation rules

- Required fields, allowed status transitions, date ranges and numeric ranges must be validated both in the interface and on the server.

- Academic session, class, section, subject and user assignment must be checked against active records and authorization scope.

- Published results and schedules require a controlled correction path and retained previous versions.

- Payments must reject invalid amounts, duplicate transaction references and unsupported status transitions.

- Application conversion must prevent duplicate official student profiles.

- Deletion should be replaced by archive or controlled correction wherever legal, audit or reporting history depends on the record.

## 34.2 Error handling

| Error class | User-facing behavior | Audit behavior |
| --- | --- | --- |
| Validation error | Show field-level guidance and preserve safe entered data | Record attempted action when material |
| Unauthorized | Do not reveal restricted record details; show access message | Record denied action and actor |
| Conflict | Explain that the record changed and offer reload/review | Record conflicting versions |
| Not found | Show safe not-found state without leaking identifiers | Record request context where needed |
| Server/integration failure | Show retry state and reference ID | Record technical error and correlation ID |

## 34.3 Audit and backup

- Audit events should identify actor, role, action, object, timestamp, school/session context, result and correlation ID.

- Sensitive changes should retain before/after summaries or change-set references without exposing secrets.

- Backup monitoring should show status, last successful backup, failure alerts, retention state and recovery-test evidence.

- Recovery must be authorized, logged and tested in a controlled environment before production reliance.

- G6 monitors backup and recovery status; the shared backend service executes infrastructure operations.

# 35. PRODUCER PHASE ACCEPTANCE AND READINESS CRITERIA

The Producer Phase is ready for implementation handoff only when the following evidence exists. Items marked pending in this document must not be silently treated as accepted.

| Readiness area | Acceptance evidence |
| --- | --- |
| Scope | Two products, shared backend and centralized database boundaries are recorded and approved |
| Roles | Director, Administrator and Teacher account structure is approved; Teacher scope rules are explicit |
| Navigation | Approved options are separated from pending options; Option 6 ownership boundaries are recorded |
| Dashboards | Director A-I and supported Administrator A-E detail are documented; Administrator F-J source confirmation is complete before build |
| Teacher interface | Dashboard, navigation, Top Bar and academic workflows receive explicit approval |
| Workflows | Create, edit, verify, approve, publish, correct, archive and history states are defined for each in-scope module |
| Permissions | Action-level matrix is approved and server-side enforcement cases are listed |
| Data | Conceptual entities, ownership, uniqueness, history and retention rules are approved |
| APIs and security | Endpoint/resource plan, authentication, authorization, audit and error contracts are reviewed |
| Backup and recovery | Backup monitoring and recovery test requirements are accepted |
| Duplication audit | No competing owners for student profiles, attendance, homework, results, timetables, policies or audit events |
| Traceability | Every approved decision is in the register and every unresolved decision has an owner/question |

# 36. FINAL DUPLICATION AND TERMINOLOGY AUDIT

The audit below applies the user's rule: matching Director dashboard information is allowed when the Director is viewing or acting under approved rights; duplication is a problem when the Administrator dashboard or navigation creates a second record owner or competing workflow.

| Area | Allowed relationship | Duplicate risk to prevent | Current control |
| --- | --- | --- | --- |
| Dashboard cards vs modules | Cards summarize and link | Dashboard stores a second copy | Read from source module |
| Option 6 vs Part B | Navigation entry point to B1-B7 | Separate academic records/workflows | One owner per function |
| Option 6 timetable vs E4 | Centralized timetable entry point | Second timetable database | Central timetable owner |
| Register vs homework | Register displays or links homework | Parallel homework history | Homework owner remains B3 |
| Results vs performance | B6 publishes results; B7 analyzes | Second marks-entry/publication path | B6 source for B7 |
| Admissions vs Students | Approved application converts to profile | Duplicate student profile | Conversion link and uniqueness check |
| G4 policies vs operating modules | Settings defines rules; modules apply | Competing policy settings | One authoritative configuration |
| Activity logs vs E5/F3 | Shared audit source with views | Separate activity stores | Single audit-event source |
| Director vs Administrator | Director may inherit and dashboard may summarize | Conflicting ownership | Director inheritance plus source-module ownership |

Terminology lock: use Director, Administrator, Teachers, Administrative Website, Consumer Mobile Application, Academic Management, Classes & Sections, Teachers & Staff, Fees & Finance, Reports & Analytics, Activity Logs and School Settings consistently. Do not introduce Principal, Accountant or DEO as additional login roles.

# 37. DECISION REGISTER FOR REMAINING APPROVALS

| ID | Decision question | Why it matters | Status |
| --- | --- | --- | --- |
| P-01 | Confirm detailed Administrator Dashboard F-J source text and exact fields/actions | Prevents unsupported dashboard implementation | Blocking for final dashboard detail |
| P-02 | Approve or revise Administrator Navigation Options 7-13 | Completes navigation scope | Pending |
| P-03 | Approve Administrator Top Bar proposal | Defines shared shell and account actions | Pending |
| P-04 | Confirm whether any distinct Part H is required after gap audit | Prevents unnecessary module creation | Pending; not proposed as approved |
| P-05 | Approve Teacher Dashboard, Navigation, Top Bar and workflows | Completes Teacher interface planning | Pending |
| P-06 | Approve action-level permission matrix | Controls create/edit/approve/publish/correct actions | Pending |
| P-07 | Approve conceptual database and API/security design | Enables implementation handoff | Pending |
| P-08 | Confirm backup retention, recovery authority and test cadence | Required for operational readiness | Pending; no school-specific policy invented |

Only P-01 is blocking for a claim that Administrator Dashboard A-J documentation is fully detailed. The other items can be reviewed sequentially, but implementation should not begin for an area whose ownership or permission decision is still pending.

# 38. NEXT APPROVAL SEQUENCE

Confirm the detailed source for Administrator Dashboard F-J.

Review and approve or revise Options 7-13, beginning with Fees & Finance.

Approve the Administrator Top Bar proposal.

Complete the functional gap audit and decide whether Parts A-G are sufficient.

Approve the Teacher interface proposal.

Approve the action-level permission matrix and workflow states.

Review the conceptual database, API, security, audit and backup requirements.

Freeze the Producer Phase baseline and begin implementation only after the acceptance criteria are met.

End of Version 1.5 historical content; Version 1.6 detailed extension continues below

# VERSION 1.6 – REMAINING PRODUCER PHASE DOCUMENTATION EXTENSION

This extension consolidates the supplied remaining-documentation request into the Version 1.5 master document. Sections 25-38 remain as the earlier high-level baseline and decision history. Sections 29-55 below provide the detailed planning and development-handoff expansion. Repeated topic names represent refinement of the same ownership boundary, not approval of duplicate modules or records.

Status rule: proposed content remains proposed, open decisions remain open, and technical implementation requirements do not silently become product approvals.

# 29. PURPOSE AND DOCUMENTATION STATUS

## 29.1 Purpose

This section completes the remaining planning and specification work required for the Producer Phase.

It expands the approved architecture, roles, modules, navigation, dashboards and operational principles into implementation-oriented documentation.

The purpose is to provide a consistent reference for future UI design, backend development, database design, API development, testing and implementation.

## 29.2 Status Definitions

Every requirement in this document must use one of the following statuses:

- APPROVED BASELINE: Explicitly approved in previous project decisions.

- PROPOSED / APPROVAL PENDING: Recommended design awaiting the user's approval.

- OPEN DECISION: Requires a specific decision or school policy.

- TECHNICAL FINALIZATION PENDING: Requires detailed technical design or validation.

- IMPLEMENTATION REQUIREMENT: A technical requirement consistent with the approved architecture.

Writing a proposal in this document does not automatically make it approved.

## 29.3 Existing Approved Baseline

The following decisions must remain unchanged unless explicitly revised:

1. Two products: Administrative Website and Parent-Student Mobile Application.

2. One shared backend ecosystem and one centralized database.

3. No direct database connection from either client application.

4. Backend: Node.js, NestJS and TypeScript.

5. Database: PostgreSQL.

6. Administrative Website: Next.js, React and TypeScript.

7. Consumer Mobile Application: React Native, Expo and TypeScript.

8. REST APIs; WebSockets where useful.

9. Modular Monolith architecture initially.

10. Exactly one Director account.

11. Exactly one Administrator account.

12. Multiple individual Teacher accounts.

13. Director inherits all Administrator functions and permissions, plus Director-specific functions.

14. Administrator combines Principal, Accountant and DEO responsibilities.

15. Teachers use the Administrative Website and have assigned-class, section and subject access.

16. Centralized Timetable Management is an important shared operational component.

17. One authoritative owning module for each operational record.

18. Server-side authorization, auditability and traceable workflows.

# 30. ADMINISTRATOR NAVIGATION – REMAINING OPTIONS

Overall status: Proposed / Approval Pending

Administrator Navigation Options 1–6 are already approved. This section documents the proposed remaining options 7–13.

These options must be reviewed individually. Their appearance in this document does not constitute approval.

## 30.1 Option 7 – Fees & Finance

Status: Proposed / Approval Pending

### Purpose

Provide the Administrator with a centralized workspace for daily fee and financial operations.

### Main Overview

- Total Fees Collected

- Pending Fees

- Overdue Fees

- Recent Fee Transactions

- Fee Collection Summary

- School Expenses Summary

### Functional Groups

The existing approved Part C remains the authoritative functional structure:

C1 – Fee Structure Management

- Create and maintain fee structures.

- Configure fee categories.

- Assign applicable fee structures.

- Maintain fee structure history.

- View active and previous fee structures.

C2 – Student Fee Management

- View student-wise fee obligations.

- View assigned fee structure.

- View installment and due-date information.

- Identify student-wise pending amounts.

- Maintain fee-related student records.

C3 – Fee Collection & Payments

- Collect student fees.

- Record payment details.

- Support approved payment methods.

- Maintain transaction references.

- Record successful, failed and cancelled transactions.

- Prevent duplicate payment recording.

C4 – Receipts Management

- Generate receipts for successful payments.

- View and reprint authorized receipts.

- Maintain receipt history.

- Link receipts to their original transactions.

C5 – Pending & Overdue Fees

- View pending fee obligations.

- View overdue fee obligations.

- Filter by class, section, student and due date.

- Maintain a clear distinction between pending and overdue.

C6 – Fee Concession & Refund

- Record concession requests.

- Record refund requests.

- Track request status.

- Maintain approval and rejection history.

- Apply approved concessions or refunds through authorized operations.

C7 – Expenses Management

- Record school expenses.

- Categorize expenses.

- Maintain expense date and amount.

- Attach supporting documents where required.

- Track expense status and authorization.

C8 – Financial Reports

- View detailed collection reports.

- View pending and overdue reports.

- View expense reports.

- View transaction summaries.

- Export authorized reports.

### Filters

- Academic Session

- Class

- Section

- Student Name or ID

- Fee Category

- Payment Status

- Payment Date

- Due Date

- Transaction Reference

- Expense Category

### Proposed Quick Actions

- Collect Fee

- View Pending Fees

- View Overdue Fees

- Recent Transactions

- Generate Receipt

- Manage Fee Structure

- Fee Concession / Refund

- Add School Expense

- View Financial Reports

### Ownership Boundaries

- Students owns the official student profile.

- Admissions owns admission applications and decisions.

- Classes & Sections owns class and section allocation.

- Fees & Finance owns fee structures, fee obligations, transactions, receipts and expense records.

- Approvals owns the approval workflow where applicable.

- Reports & Analytics owns consolidated cross-module financial analysis.

- School Settings owns authoritative school-wide policy parameters.

Detailed approval authority for concessions, refunds and expenses remains an Open Decision.

## 30.2 Option 8 – Reports & Analytics

Status: Proposed / Approval Pending

### Purpose

Provide a consolidated reporting and analytical workspace without creating duplicate operational records.

### Proposed Sections

8.1 School Overview Reports

- Total students.

- Total teaching staff.

- Total non-teaching staff.

- Class and section statistics.

- Current academic-session overview.

8.2 Student Reports

- Student admission reports.

- Class and section distribution.

- Student status reports.

- Student record summaries.

8.3 Attendance Reports

- Student attendance.

- Staff attendance.

- Class-wise attendance.

- Section-wise attendance.

- Date-range attendance trends.

- Incomplete attendance submissions.

8.4 Academic Reports

- Examination schedules.

- Examination completion status.

- Published results.

- Class-wise performance.

- Subject-wise performance.

- Academic performance trends.

8.5 Financial Reports

- Fee collection.

- Pending fees.

- Overdue fees.

- Refunds and concessions.

- Expenses.

- Financial summaries.

8.6 Staff Reports

- Staff attendance.

- Staff workload.

- Assigned responsibilities.

- Leave records.

- Staff activity summaries.

8.7 Operational Reports

- Pending administrative tasks.

- Pending approvals.

- Incomplete records.

- Recent system activities.

- Module-wise operational status.

### Common Reporting Capabilities

- Date filters.

- Academic-session filters.

- Class and section filters.

- Search and sorting.

- Authorized PDF and spreadsheet export.

- Print.

- Report history.

- Access-controlled report viewing.

### Ownership Boundary

Reports & Analytics reads authorized information from source modules. It does not become a second owner of attendance, academic, fee, staff or student records.

Detailed report formats and access permissions remain pending.

## 30.3 Option 9 – Announcements

Status: Proposed / Approval Pending

### Purpose

Provide a centralized place for school announcements and official communication.

### Proposed Features

- Create announcement.

- Edit draft announcement.

- Publish announcement.

- Schedule publication.

- Archive announcement.

- View announcement history.

- Select intended audience.

- Add attachments where permitted.

### Proposed Announcement Fields

- Announcement ID

- Title

- Description

- Category

- Target Audience

- Publication Date and Time

- Expiry Date, if applicable

- Created By

- Current Status

- Attachment References

- Publication History

### Proposed Statuses

Draft, Scheduled, Published, Expired, Archived.

### Ownership Boundary

Announcements are authored school communications. Event-generated system alerts remain part of Notifications.

## 30.4 Option 10 – Approvals

Status: Proposed / Approval Pending

### Purpose

Provide a centralized workspace for requests requiring authorized decisions.

### Proposed Request Categories

- Admission Requests

- Fee Concession Requests

- Refund Requests

- Expense Requests

- Staff Leave Requests

- Other Administrative Requests

### Proposed Request Information

- Request ID

- Request Category

- Requester

- Submission Date

- Related Student or Staff Record

- Requested Action

- Supporting Documents

- Current Status

- Assigned Approver

- Decision Date

- Decision Remarks

### Proposed Actions

- Open Request

- Review Details

- Approve

- Reject

- Request Additional Information, if permitted

- View Decision History

### Approval Rules

- Only an authorized approver can decide a request.

- Approval and rejection must be recorded.

- Rejection reasons should be recorded.

- Duplicate decisions must be prevented.

- The decision actor and timestamp must be retained.

- A request must not be treated as approved merely because it is submitted.

### Open Decision

The exact approval authority of the Director and Administrator for each request category, including financial thresholds, must be finalized separately.

## 30.5 Option 11 – User Management

Status: Proposed / Approval Pending

### Purpose

Manage authorized system accounts and their access.

### Proposed Sections

11.1 User Directory

- Director account.

- Administrator account.

- Teacher accounts.

- Account status.

- Assigned role.

- Assigned school scope.

11.2 Teacher Account Management

- Create individual Teacher account.

- Link Teacher account to an existing Teacher record.

- Activate or deactivate account.

- View account history.

- Review assigned access.

11.3 Role and Permission Management

- Apply approved role permissions.

- Apply assigned class, section and subject restrictions.

- Review permission changes.

- Maintain permission history.

11.4 Account Security

- First-login process.

- Password reset.

- Account recovery.

- Session revocation.

- Suspicious-login monitoring.

- Account deactivation.

### Important Account Rules

- Exactly one Director account.

- Exactly one Administrator account.

- Multiple individual Teacher accounts.

- No shared Teacher login.

- Account creation must be controlled.

- Account identity and staff/student records must not be confused.

- Access must be checked on the backend.

### Open Decision

The final authority for creating accounts, changing roles, recovering accounts and approving account reactivation must be confirmed.

## 30.6 Option 12 – Activity Logs

Status: Proposed / Approval Pending

### Purpose

Maintain a searchable and traceable record of important system actions.

### Proposed Activity Categories

- Student Activities

- Admission Activities

- Teacher and Staff Activities

- Attendance Activities

- Academic Activities

- Examination and Result Activities

- Fee and Finance Activities

- Approval Activities

- User and Permission Activities

- System and Security Activities

### Activity Record Fields

- Activity ID

- Actor Account

- Actor Role

- Action

- Module

- Related Record

- Date and Time

- Previous Value, where appropriate

- Updated Value, where appropriate

- Result or Status

- Relevant Context

### Functional Capabilities

- Search activities.

- Filter by date.

- Filter by user.

- Filter by role.

- Filter by module.

- Open related records, subject to authorization.

- View change history.

### Security Rules

- Ordinary users cannot edit or delete audit history.

- Sensitive information must not be unnecessarily exposed.

- Security events must be separately identifiable.

- Audit access must itself be permission-controlled.

## 30.7 Option 13 – School Settings

Status: Proposed / Approval Pending

### Purpose

Provide access to school-wide configuration and institutional settings.

### Proposed Sections

13.1 School Profile

- School name.

- Logo.

- Address.

- Contact details.

- Institutional information.

13.2 Academic Session

- Session creation.

- Session activation.

- Session closure.

- Session history.

13.3 School Calendar

- Holidays.

- Working days.

- Important dates.

- Academic events.

13.4 School Policies

- Attendance policy parameters.

- Fee policy parameters.

- Examination policy parameters.

- Other authorized school-wide policies.

13.5 System Preferences

- Date and time format.

- Language preferences.

- Notification preferences.

- Other approved system configuration.

13.6 Backup and Data Oversight

- Backup status.

- Backup history.

- Archive monitoring.

- Authorized recovery requests.

- Recovery activity history.

### Ownership Boundary

School Settings owns the authoritative configuration parameters. Operating modules apply those parameters.

The actual backup and restoration operations are performed by the backend infrastructure, not by a dashboard shortcut.

# 31. ADMINISTRATOR TOP BAR

Status: Proposed / Approval Pending

The proposed Administrator Top Bar contains:

1. School Logo and Name.

2. Global Search.

3. Notifications.

4. Administrator Profile.

5. Account Settings.

6. Logout.

## 31.1 Global Search

Search should locate authorized records and modules, such as:

- Students.

- Teachers and Staff.

- Classes and Sections.

- Admissions.

- Fee records.

- Examination records.

- Relevant operational records.

Search results must respect the Administrator's access rights.

## 31.2 Notifications

Proposed capabilities:

- Unread count.

- Recent notifications.

- View all notifications.

- Open related record.

- Mark as read.

- Mark as unread, if supported.

- Filter by category.

## 31.3 Administrator Profile

Display account identity and role information.

## 31.4 Account Settings

Proposed options:

- Change password.

- Review account information.

- Manage permitted preferences.

- Review active sessions where supported.

Sensitive changes may require re-authentication.

## 31.5 Logout

Logout must terminate the authorized session according to the backend session-management design.

# 32. TEACHER ADMINISTRATIVE WEBSITE

Status: Proposed / Approval Pending

The Teacher interface must be designed around assigned academic responsibilities rather than school-wide administrative authority.

Teachers use the Administrative Website. The Parent-Student Mobile Application is not the Teacher's primary working interface.

## 32.1 Teacher Access Model

Each Teacher has an individual account.

The system must identify:

- Teacher account.

- Teacher's staff record.

- Assigned classes.

- Assigned sections.

- Assigned subjects.

- Class Teacher responsibilities, where applicable.

- Authorized academic actions.

Teachers must not access unrelated classes, sections or student records.

## 32.2 Proposed Teacher Navigation

1. Dashboard

2. My Classes & Sections

3. Attendance

4. Digital Class Register

5. Homework

6. Assignments

7. Study Materials

8. Examination & Results – subject to approved permissions

9. Timetable

10. Announcements

11. My Profile

All items in this proposed navigation require approval before being treated as final.

## 32.3 Teacher Dashboard

Proposed dashboard components:

A. Welcome

- Teacher name.

- School name.

- Current academic session.

- Date and day.

B. My Teaching Overview

- Assigned classes.

- Assigned sections.

- Assigned subjects.

- Class Teacher responsibility, if applicable.

C. Today's Timetable

- Period.

- Class and section.

- Subject.

- Time.

- Room, if applicable.

D. Attendance Work

- Attendance tasks for assigned groups.

- Submission status.

- Incomplete attendance records.

E. Digital Class Register

- Daily classwork records.

- Homework records.

- Submission status.

F. Assignments

- Active assignments.

- Submission status.

- Checking tasks.

G. Study Materials

- Recently uploaded materials.

- Published materials.

- Material history.

H. Academic Tasks

- Authorized examination or marks-related tasks.

- Pending verification tasks, if applicable.

I. Notifications

- Relevant academic announcements.

- Timetable changes.

- Administrative instructions.

Dashboard figures must be based only on the Teacher's authorized scope.

## 32.4 My Classes & Sections

Proposed capabilities:

- View assigned classes.

- View assigned sections.

- View assigned subjects.

- View student lists for assigned groups.

- View class and section details.

- Open authorized student academic records.

Teachers must not independently change official student class allocation unless an explicit permission is later approved.

## 32.5 Attendance

Proposed workflow:

1. Teacher selects an assigned class and section.

2. Teacher selects the relevant date.

3. System loads the authorized student list.

4. Teacher records attendance statuses.

5. System validates required entries.

6. Teacher reviews the attendance summary.

7. Teacher submits attendance.

8. System records actor and submission time.

9. Authorized users can review the submitted record.

Proposed statuses:

- Present

- Absent

- Late

- Leave

Not Submitted must remain a submission state, not an attendance status.

### Open Decision

The following must be finalized:

- Whether Teachers can edit attendance after submission.

- Whether Class Teachers can correct subject Teacher submissions.

- Whether Administrator approval is required for corrections.

- Whether corrections require remarks.

## 32.6 Digital Class Register

The Digital Class Register must support the approved Class Teacher daily-record responsibility.

Proposed record fields:

- Date

- Class

- Section

- Subject

- Teacher

- Topics Covered

- Classwork

- Homework

- Related Materials

- Submission Time

- Record Status

The Class Teacher's daily classwork/homework record must remain visible to authorized school administrators and the Director.

### Open Decision

Whether subject Teachers can directly submit individual subject entries or whether only the Class Teacher submits the consolidated daily record must be finalized.

## 32.7 Homework Management

Proposed capabilities:

- Create homework for assigned groups.

- Select subject.

- Add instructions.

- Set due date.

- Attach permitted study material.

- Edit before publication, subject to permissions.

- View published homework.

- Review completion information where available.

Homework must be linked to the correct class, section and subject.

## 32.8 Assignment Management

Teachers may issue and check assignments for their assigned classes, sections and subjects.

Proposed capabilities:

- Create assignment.

- Set instructions.

- Set submission deadline.

- Attach reference material.

- View student submissions.

- Review submissions.

- Record marks or feedback where authorized.

- Maintain submission history.

Assignment Management remains a Teacher responsibility; it must not recreate the excluded Administrator Assignment Management group B4.

## 32.9 Study Materials

Proposed capabilities:

- Upload notes.

- Upload study documents.

- Link material to class, section and subject.

- Publish or unpublish material where authorized.

- View uploaded-material history.

File type, file size and storage restrictions require technical finalization.

## 32.10 Examination and Results

Teachers may receive examination-related tasks only within their assigned subjects and classes.

The final permissions for:

- Marks entry.

- Marks correction.

- Verification.

- Submission.

- Result preparation.

- Result publication.

remain Open Decisions.

The approved rule remains that Director and Administrator have equal rights to create, edit, update and publish examination schedules, including published schedules.

Teachers must not receive those administrative rights automatically.

## 32.11 Teacher Timetable

Teachers can view their authorized timetable.

They may receive notifications about:

- Period changes.

- Substitution duties.

- Temporary timetable changes.

- Room changes.

The timetable's authoritative data remains in centralized Timetable Management.

## 32.12 Teacher Profile

Proposed capabilities:

- View profile.

- View assigned subjects and classes.

- View permitted staff information.

- Change permitted personal account settings.

- Logout securely.

Official staff-record changes remain under the appropriate administrative module.

# 33. CENTRALIZED TIMETABLE MANAGEMENT – DETAILED SPECIFICATION

Status: High-Level Scope Approved; Detailed Workflow Proposed / Approval Pending

## 33.1 Purpose

Timetable Management is a centralized operational component shared by the Administrative Website and authorized backend modules.

It must not be independently recreated inside Teachers & Staff, Classes & Sections, Academic Management or the Teacher Dashboard.

## 33.2 Core Ownership

The Timetable Management component is the authoritative owner of timetable records.

Other modules may:

- Read timetable information.

- Display authorized timetable views.

- Use timetable information for coordination.

- Receive timetable-change notifications.

They must not create competing timetable records.

## 33.3 Timetable Views

The system should support:

1. Class-wise timetable.

2. Section-wise timetable.

3. Subject-wise timetable.

4. Teacher-wise timetable.

5. Day-wise timetable.

6. Period-wise timetable.

## 33.4 Timetable Data

Proposed timetable information:

- Academic Session

- Class

- Section

- Day

- Period Number

- Start Time

- End Time

- Subject

- Assigned Teacher

- Classroom or Room, where applicable

- Timetable Status

- Effective Date

- Revision Number

Exact database fields require technical finalization.

## 33.5 Timetable Creation Workflow

1. Select the active academic session.

2. Select class and section.

3. Define working days and periods.

4. Define period timings and breaks.

5. Allocate subjects.

6. Allocate Teachers.

7. Allocate classrooms, if applicable.

8. Run conflict validation.

9. Review the timetable.

10. Save as Draft.

11. Submit or publish according to authorized permissions.

12. Maintain the published version and its history.

## 33.6 Conflict Detection

The system should detect:

- Teacher assigned to two classes in the same period.

- Same section assigned multiple conflicting periods.

- Classroom assigned to multiple simultaneous classes.

- Invalid period timings.

- Period overlap.

- Missing required allocations.

- Inactive or unavailable Teacher assignment.

The system must clearly identify the conflicting records.

## 33.7 Timetable Changes

Authorized users should be able to:

- Edit a draft timetable.

- Revise an existing timetable.

- Publish an updated timetable.

- Record the effective date of changes.

- View previous versions.

Changes to an already published timetable must preserve its history.

## 33.8 Teacher Substitution

Proposed substitution workflow:

1. Identify an unavailable Teacher or affected period.

2. Select the affected class and section.

3. Identify an eligible substitute Teacher.

4. Check availability and conflicts.

5. Review the proposed substitution.

6. Save the substitution.

7. Notify affected Teachers and authorized users.

8. Retain the original timetable and substitution history.

Temporary substitutions must not silently overwrite the permanent timetable.

## 33.9 Timetable History

Maintain:

- Previous timetable versions.

- Changes made.

- Actor.

- Date and time.

- Reason, where required.

- Publication status.

- Effective period.

## 33.10 Timetable Integration

- Classes & Sections uses timetable information for class coordination.

- Teachers & Staff uses it for Teacher workload and duty coordination.

- Teacher Dashboard displays assigned periods.

- Announcements and Notifications may communicate changes.

- Reports & Analytics may summarize timetable information.

No consuming module becomes a second timetable owner.

# 34. END-TO-END BUSINESS WORKFLOWS

The following workflows establish how the modules interact. Exact screen layouts and field-level details remain subject to the relevant approvals.

## 34.1 Admission to Student Profile

1. An admission application is created.

2. The application receives a unique identifier.

3. Required information and documents are recorded.

4. The application is reviewed.

5. The application is approved or rejected by an authorized user.

6. An approved application becomes eligible for conversion.

7. An authorized conversion operation creates the official Student Profile.

8. The system checks for duplicate profiles.

9. The Student Profile receives its official identifier.

10. The student is allocated to a class and section through the appropriate allocation workflow.

Rules:

- Pending applications are not active student profiles.

- Rejected applications do not become student profiles.

- Conversion must be an explicit action.

- Duplicate conversion must be prevented.

- Admission history must remain available.

## 34.2 Student Class and Section Allocation

1. Open an official Student Profile.

2. Select the active academic session.

3. Select the class.

4. Select the section.

5. Validate the allocation.

6. Save the allocation.

7. Retain previous allocation history.

8. Display the updated allocation in authorized views.

Student personal information remains owned by Students. Class and section allocation remains owned by Classes & Sections.

## 34.3 Attendance Submission

1. Teacher opens an assigned class and section.

2. System loads the authorized student list.

3. Teacher enters attendance.

4. System validates attendance entries.

5. Teacher reviews the summary.

6. Teacher submits the record.

7. Submission is timestamped.

8. Authorized administrative users can review it.

9. Any permitted correction is audited.

Not Submitted must not be counted as Absent.

## 34.4 Daily Class Register

1. Authorized Teacher opens the Digital Class Register.

2. Selects the date, class, section and subject.

3. Enters classwork and homework information.

4. Adds relevant study materials if permitted.

5. Reviews the entry.

6. Submits the daily record.

7. System stores the record and its history.

8. Director and authorized Administrator can view it.

The exact consolidated-versus-subject-wise submission responsibility remains pending.

## 34.5 Examination Schedule

1. Administrator or Director opens Examination Management.

2. Creates or selects an examination.

3. Enters schedule details.

4. System validates date, time and applicable conflicts.

5. Authorized user saves or publishes the schedule.

6. Changes to published schedules are permitted to both Director and Administrator.

7. The system records revision history.

8. Relevant notifications may be generated.

## 34.6 Results Workflow

1. Examination is available.

2. Authorized users enter or import marks.

3. System validates required values.

4. Results undergo the approved verification process.

5. Authorized user publishes results.

6. Published results become available to permitted users.

7. Corrections to published results retain history.

The exact Teacher marks-entry and verification permissions remain pending.

## 34.7 Fee Collection

1. Administrator opens the relevant Student Fee record.

2. System displays the applicable fee obligation.

3. Administrator records the payment.

4. System validates the transaction.

5. The payment is recorded with a unique transaction reference.

6. Only a successful payment is counted as collected.

7. A receipt is generated for the successful payment.

8. Transaction and receipt history are retained.

Failed and cancelled transactions must not be counted as collected fees.

## 34.8 Concession and Refund

1. An authorized request is created.

2. Supporting information is recorded.

3. The request is submitted.

4. The authorized approver reviews it.

5. The decision is recorded.

6. Approved operations are applied through Fees & Finance.

7. Rejected requests retain the rejection reason.

8. Audit history is maintained.

Approval roles and financial thresholds remain pending.

## 34.9 Expense Management

1. An expense record is created.

2. Category, amount, date and description are recorded.

3. Supporting documents are attached where required.

4. The request follows the approved authorization process.

5. Decision and payment status are recorded.

6. Expense reports reflect the authoritative record.

## 34.10 Staff Leave

1. Staff member submits a leave request through the authorized process.

2. Request details are recorded.

3. Request is reviewed by the authorized approver.

4. Decision and remarks are recorded.

5. Approved leave is reflected in relevant staff records.

6. Attendance and leave reporting use the correct source records.

Exact approval authority remains pending.

## 34.11 Announcement and Notification

Announcement workflow:

1. Authorized user creates an announcement.

2. Selects audience.

3. Adds content and optional attachments.

4. Saves as draft or schedules publication.

5. Publishes the announcement.

6. System preserves publication history.

Notification workflow:

1. A relevant system event occurs.

2. Backend identifies eligible recipients.

3. A notification is generated.

4. Recipient sees the notification.

5. Read/unread state is maintained.

6. Opening the notification leads to an authorized related record.

An announcement is not the same as a system-generated notification.

# 35. ACTION-LEVEL PERMISSION MATRIX

Status: Technical and Policy Finalization Pending

The approved role model remains unchanged. This section establishes the permission framework without inventing unapproved approval authority.

## 35.1 Permission Dimensions

Permissions must be evaluated using:

- Role.

- Module.

- Action.

- Record ownership.

- Assigned class and section.

- Assigned subject.

- Academic session.

- Record status.

- Approval authority.

- Sensitive-data restrictions.

## 35.2 Proposed Permission Actions

- View

- Create

- Edit

- Submit

- Approve

- Reject

- Publish

- Archive

- Export

- Correct

- Deactivate

- Restore, where authorized

## 35.3 Director

Approved baseline:

- All Administrator functions and permissions.

- Director-specific monitoring.

- Overall school reports.

- Financial reports.

- Administrative activity monitoring.

- Important approvals.

- Major school-level decisions.

Director has exactly one account.

## 35.4 Administrator

Approved baseline:

- Daily school administration.

- Principal-related operations.

- Accountant-related operations.

- DEO-related operations.

- Access according to the approved Administrator functional framework.

Director and Administrator have equal rights for examination schedule creation, editing, updating and publication, including published schedules.

## 35.5 Teachers

Approved baseline:

- Individual accounts.

- Assigned classes and sections.

- Assigned subjects.

- Attendance and academic responsibilities.

- Homework, assignments and study materials.

- Authorized academic-record operations.

Teacher access must remain restricted to assigned academic scope.

## 35.6 Permission Decision Register

The following require explicit finalization:

1. Attendance correction after submission.

2. Class Teacher versus subject Teacher register submission.

3. Teacher marks entry.

4. Teacher marks correction.

5. Teacher result verification.

6. Teacher result publication.

7. Admission approval authority.

8. Fee concession approval authority.

9. Refund approval authority.

10. Expense approval authority.

11. Staff leave approval authority.

12. Account creation and role-change authority.

13. Data export permissions.

14. Archive and restore permissions.

No permission should be granted merely because a user can see a module.

# 36. LOGICAL DATA ARCHITECTURE AND MODULE OWNERSHIP

Status: Logical Baseline; ERD and Physical Schema Technical Finalization Pending

## 36.1 Core Principle

The centralized PostgreSQL database is the authoritative data store.

Each operational record must have one authoritative owner.

Other modules may reference or display that record but must not create a competing copy.

## 36.2 Proposed Logical Data Domains

A. Institutional Domain

- School

- School Profile

- Academic Session

- School Calendar

- School Policy

B. Identity and Access Domain

- User Account

- Role

- Permission

- Account Session

- Account Status

- Security Event

C. Student Domain

- Student Profile

- Parent/Guardian Information

- Student Status

- Student Record History

D. Admission Domain

- Admission Application

- Application Documents

- Application Review

- Admission Decision

- Student Conversion Reference

E. Staff Domain

- Teacher Record

- Staff Record

- Staff Category

- Staff Assignment

- Staff Attendance

- Leave Request

F. Academic Structure Domain

- Class

- Section

- Subject

- Class Teacher Assignment

- Subject Teacher Assignment

- Student Allocation

G. Timetable Domain

- Timetable

- Timetable Period

- Timetable Assignment

- Timetable Revision

- Teacher Substitution

H. Academic Domain

- Attendance

- Digital Class Register

- Homework

- Assignment

- Assignment Submission

- Study Material

- Examination

- Examination Schedule

- Marks

- Result

- Academic Record

I. Finance Domain

- Fee Structure

- Student Fee Obligation

- Payment Transaction

- Receipt

- Concession Request

- Refund Request

- Expense Record

J. Communication Domain

- Announcement

- Notification

- Notification Recipient State

- Attachment Reference

K. Governance Domain

- Approval Request

- Approval Decision

- Activity Log

- Audit Record

L. Reporting Domain

- Report Definition

- Report Execution History

- Scheduled Report Configuration

## 36.3 Ownership Map

| Record | Authoritative Owner |
| --- | --- |
| Official Student Profile | Students |
| Admission Application | Admissions |
| Class and Section Structure | Classes & Sections |
| Student Class Allocation | Classes & Sections |
| Teacher and Staff Record | Teachers & Staff |
| Staff Attendance and Leave | Staff & Operational Management |
| Timetable | Centralized Timetable Management |
| Student Attendance | Attendance Management |
| Daily Class Register | Digital Class Register |
| Homework | Homework Management |
| Teacher-created Assignments | Teacher Assignment Workflow |
| Examination Schedule | Examination Management |
| Results | Results Management |
| Fee Structure | Fee Structure Management |
| Payment Transaction | Fee Collection & Payments |
| Receipt | Receipts Management |
| Expense | Expenses Management |
| Approval Decision | Approvals |
| Announcement | Announcements |
| Notification | Notifications |
| Activity History | Activity Logs |
| Institutional Configuration | School Settings |

## 36.4 Data Integrity Requirements

- Unique identifiers for authoritative records.

- Foreign-key relationships where appropriate.

- Validation of referenced records.

- Protection against duplicate admission conversion.

- Protection against duplicate payment recording.

- Academic-session association where relevant.

- Record status validation.

- Controlled deletion and archival.

- Historical traceability.

- School-level data isolation.

## 36.5 Historical Data

Consequential records should retain history.

Where a record is changed, the system should preserve appropriate information about:

- Previous value.

- Updated value.

- Actor.

- Timestamp.

- Reason, where required.

## 36.6 Pending Technical Deliverables

- Entity Relationship Diagram.

- Final table definitions.

- Data dictionary.

- Field types and lengths.

- Primary and foreign keys.

- Unique constraints.

- Indexing strategy.

- Migration plan.

- Retention and archival rules.

This section defines the logical structure, not final SQL migrations.

# 37. BACKEND MODULE AND API SPECIFICATION

Status: Architecture Approved; Exact API Contracts Technical Finalization Pending

## 37.1 Backend Architecture

The backend will use:

- Node.js.

- NestJS.

- TypeScript.

- PostgreSQL.

- Modular Monolith architecture.

- REST APIs.

- WebSockets where useful.

## 37.2 Proposed Backend Modules

1. Authentication Module.

2. Authorization Module.

3. User Management Module.

4. School Settings Module.

5. Student Module.

6. Admissions Module.

7. Teacher and Staff Module.

8. Classes and Sections Module.

9. Timetable Module.

10. Attendance Module.

11. Digital Class Register Module.

12. Homework Module.

13. Assignment Module.

14. Study Material Module.

15. Examination Module.

16. Results Module.

17. Fees and Finance Module.

18. Approvals Module.

19. Announcements Module.

20. Notifications Module.

21. Reports and Analytics Module.

22. Activity Logs Module.

23. File Management Module.

24. Backup and Recovery Integration.

These are internal backend boundaries, not necessarily separate deployed services.

## 37.3 API Design Principles

- Consistent resource naming.

- Server-side authentication.

- Server-side authorization.

- Input validation.

- Consistent error responses.

- Pagination for large lists.

- Filtering and sorting.

- Appropriate transaction handling.

- Duplicate-request protection for sensitive operations.

- Audit logging.

- Versioned API evolution.

## 37.4 API Functional Groups

The following are functional API groups, not final endpoint contracts:

- Authentication and sessions.

- Users and permissions.

- Students.

- Admissions.

- Teachers and staff.

- Classes and sections.

- Timetable.

- Attendance.

- Digital class register.

- Homework and assignments.

- Study materials.

- Examinations.

- Results.

- Fees and payments.

- Receipts.

- Expenses.

- Approvals.

- Announcements.

- Notifications.

- Reports.

- Activity logs.

- School settings.

- File handling.

## 37.5 API Response Requirements

Responses should provide:

- Operation status.

- Relevant record identifier.

- Authorized response data.

- Validation information where applicable.

- Pagination metadata where needed.

Sensitive fields must not be returned to unauthorized users.

## 37.6 Error Handling

The backend must distinguish:

- Authentication failure.

- Authorization failure.

- Invalid input.

- Missing record.

- Duplicate operation.

- Invalid state transition.

- Conflict.

- Rate-limit response.

- Internal server error.

Error responses must not expose passwords, secrets, internal stack traces or sensitive database details.

## 37.7 Real-Time Communication

WebSockets may be used where justified for:

- Relevant notifications.

- Timetable changes.

- Important operational alerts.

- Other approved live updates.

REST APIs remain the normal request/response interface.

## 37.8 Pending Deliverables

- Exact endpoint list.

- HTTP methods.

- Request schemas.

- Response schemas.

- Authentication requirements.

- Permission requirements.

- Error-code catalogue.

- Pagination conventions.

- API versioning policy.

- OpenAPI documentation.

- Integration tests.

# 38. SECURITY, PRIVACY AND ACCOUNT PROTECTION

Status: Security Baseline Approved; Detailed Security Design Technical Finalization Pending

## 38.1 Authentication

- Individual accounts.

- Secure password hashing.

- Secure session management.

- Logout and session revocation.

- Password reset and recovery workflow.

- Controlled account provisioning.

## 38.2 Authorization

- Server-side role-based authorization.

- Record-level authorization.

- Assigned class and section restrictions.

- Subject-level restrictions.

- Sensitive-operation checks.

- No reliance on frontend button visibility for security.

## 38.3 Login Protection

- Rate limiting.

- Suspicious-login detection.

- Risk-based CAPTCHA or additional verification.

- Login-event logging.

- Secure recovery procedures.

CAPTCHA is not required on every normal login by default.

## 38.4 Data Protection

- Encrypted transport.

- Appropriate protection for stored sensitive information.

- Restricted access to personal and financial data.

- Secure file handling.

- Prevention of unauthorized record disclosure.

## 38.5 Auditability

Material actions must be traceable.

Examples:

- Student profile changes.

- Admission decisions.

- Attendance corrections.

- Examination schedule changes.

- Result publication.

- Fee collection.

- Refund and concession decisions.

- Permission changes.

- Account activation and deactivation.

## 38.6 File Security

- Validate file type.

- Validate file size.

- Restrict access to authorized users.

- Avoid public exposure of private school documents.

- Maintain references to uploaded files.

- Define retention and deletion policies.

## 38.7 School Data Isolation

The system must preserve a school/institution boundary in the data model.

The final multi-school tenancy model and hosting topology require technical validation.

# 39. VALIDATION AND BUSINESS RULES

## 39.1 Common Rules

- Required fields must be validated.

- Invalid state transitions must be blocked.

- Duplicate records must be prevented where applicable.

- Sensitive operations must be authorized.

- Material changes must be traceable.

- Data must be associated with the correct school and academic session.

## 39.2 Student and Admission Rules

- Admission application and Student Profile are separate records.

- Only an approved application may enter the authorized conversion process.

- Duplicate Student Profiles must be prevented.

- Pending applications must not count as active students.

## 39.3 Class and Section Rules

- A section must belong to a valid class.

- Student allocation must reference valid class and section records.

- Historical allocations must be preserved.

- One designated Class Teacher per class-section at a time, according to the approved structure.

## 39.4 Attendance Rules

- Present, Absent, Late and Leave are distinct statuses.

- Not Submitted is a submission state.

- Not Submitted must not be treated as Absent.

- Corrections must be audited.

- Attendance reports must use the authoritative attendance records.

## 39.5 Academic Rules

- Examination schedules must be validated.

- Published schedule changes must retain history.

- Director and Administrator retain equal examination schedule rights.

- Result publication must follow the authorized workflow.

- Published-result corrections must be traceable.

## 39.6 Financial Rules

- Only successful payments count as collected.

- Failed and cancelled transactions do not count as collected.

- Pending and overdue fees are distinct.

- Receipts must reference the relevant successful transaction.

- Refund and concession operations must follow authorized decisions.

- Duplicate payment requests must be protected against.

## 39.7 Approval Rules

- Only authorized approvers can decide requests.

- Approval decisions must be recorded.

- Rejection reasons should be recorded.

- Duplicate decisions must be prevented.

- The original request and decision history must remain traceable.

# 40. SCREEN INVENTORY AND FIELD-LEVEL DESIGN REQUIREMENTS

Status: Screen Inventory Baseline; Detailed UI Design Pending

Every module must eventually have a screen inventory containing:

1. List or overview screen.

2. Detail screen.

3. Create form, where applicable.

4. Edit form, where applicable.

5. Search and filter controls.

6. Status display.

7. History view, where applicable.

8. Permission-specific actions.

9. Empty state.

10. Loading state.

11. Error state.

12. Confirmation for consequential operations.

## 40.1 Form Specification

Each form must document:

- Field name.

- Field purpose.

- Data type.

- Required or optional status.

- Validation rule.

- Default value, if applicable.

- Editable status.

- Visibility permission.

- Error message.

- Related record.

## 40.2 List Screen Specification

Each list must document:

- Displayed columns.

- Search behaviour.

- Filters.

- Sorting.

- Pagination.

- Row actions.

- Access rules.

- Export rules.

- Empty and error states.

## 40.3 Detail Screen Specification

Each detail screen must document:

- Main record information.

- Related records.

- Current status.

- Available actions.

- History.

- Attachments.

- Permission restrictions.

## 40.4 Dashboard Rule

A dashboard is a summary and shortcut surface.

It must not become a second place where operational records are independently created or maintained unless an explicitly approved quick action opens the authoritative module workflow.

# 41. REPORTING, EXPORT AND DATA PRESENTATION

## 41.1 Reporting Principles

- Source modules own operational data.

- Reports & Analytics consolidates authorized data.

- Dashboard cards show summaries.

- Detailed reporting remains in the appropriate reporting workspace.

- Reports must identify the relevant academic session and date range.

## 41.2 Export Rules

Exports must:

- Respect user permissions.

- Include only authorized fields.

- Use appropriate file formats.

- Identify the report generation time.

- Avoid exposing unnecessary personal information.

## 41.3 Report History

Where report history is required, retain:

- Report type.

- Requested by.

- Request time.

- Applied filters.

- Output status.

- Authorized output reference.

# 42. NOTIFICATIONS AND COMMUNICATION REQUIREMENTS

## 42.1 Notification Events

Potential event categories include:

- Admission updates.

- Approval decisions.

- Fee transactions.

- Refund and concession decisions.

- Attendance alerts.

- Examination schedule changes.

- Result publication.

- Staff requests.

- Timetable changes.

- Important system alerts.

## 42.2 Notification Record

A notification should contain:

- Notification ID.

- Recipient.

- Title.

- Description.

- Category.

- Creation time.

- Read/unread state.

- Related module.

- Related record reference.

## 42.3 Delivery and Read State

Notification generation, delivery and read state must be handled as separate concepts.

A notification being read must not delete or modify the source record.

## 42.4 Announcements

Announcements are authored communications.

They must have their own publication status and history.

Any acknowledgement or comment feature remains subject to approval.

# 43. FILE STORAGE AND DOCUMENT MANAGEMENT

## 43.1 Purpose

The system may store or reference documents associated with:

- Admissions.

- Student records.

- Staff records.

- Assignments.

- Study materials.

- Expenses.

- Approval requests.

- Announcements.

- Other authorized records.

## 43.2 File Metadata

Proposed metadata:

- File ID.

- Original File Name.

- Storage Reference.

- File Type.

- File Size.

- Uploaded By.

- Upload Time.

- Related Module.

- Related Record.

- Access Classification.

## 43.3 Rules

- Files must be linked to authoritative records.

- Access must be checked on the backend.

- File references must not be treated as public access permission.

- File replacement or removal must follow defined history and retention rules.

- Storage provider selection remains a technical decision.

# 44. BACKUP, RECOVERY AND OPERATIONAL CONTINUITY

Status: Functional Responsibility Defined; Technical Targets Pending

## 44.1 Responsibilities

School Settings G6 provides oversight of backup and data-management status.

The backend infrastructure performs actual backup and restoration operations.

## 44.2 Required Capabilities

- Backup status monitoring.

- Backup history.

- Backup failure alerts.

- Authorized recovery requests.

- Recovery activity records.

- Verification after restoration.

## 44.3 Technical Decisions Pending

- Backup frequency.

- Retention period.

- Recovery Point Objective.

- Recovery Time Objective.

- Backup encryption.

- Off-site storage.

- Restoration testing schedule.

- Disaster recovery procedure.

These values must be selected through technical and operational review rather than invented in this document.

# 45. TESTING AND QUALITY ASSURANCE PLAN

Status: Test Strategy Baseline; Detailed Test Cases Pending

## 45.1 Testing Categories

A. Functional Testing

- Verify each module's intended operations.

- Verify form validation.

- Verify status transitions.

- Verify filters and search.

- Verify dashboard summaries.

B. Role-Based Access Testing

- Director access.

- Administrator access.

- Teacher access.

- Assigned-class restrictions.

- Assigned-subject restrictions.

- Unauthorized access attempts.

C. Workflow Testing

- Admission to Student conversion.

- Student class allocation.

- Attendance submission and correction.

- Daily class register.

- Examination scheduling.

- Result publication.

- Fee collection and receipt.

- Refund and concession.

- Expense approval.

- Staff leave.

D. Integration Testing

- Website to backend.

- Backend to PostgreSQL.

- Module-to-module data references.

- Notifications.

- File storage.

- Timetable consumers.

E. Security Testing

- Authentication.

- Authorization.

- Session handling.

- Rate limiting.

- Input validation.

- File access.

- Audit logging.

- Data isolation.

F. Performance Testing

- List loading.

- Search.

- Dashboard summaries.

- Report generation.

- Concurrent operations.

G. Recovery Testing

- Backup verification.

- Restoration verification.

- Data consistency after recovery.

## 45.2 Acceptance Criteria

A feature should not be marked complete merely because its screen exists.

It must:

1. Perform its intended operation.

2. Use the authoritative backend record.

3. Validate input.

4. Enforce authorization.

5. Handle errors.

6. Preserve history where required.

7. Pass its relevant test cases.

8. Avoid duplicate ownership.

9. Work with connected modules.

10. Meet its approved requirements.

## 45.3 Test Case Format

Each test case should contain:

- Test Case ID.

- Module.

- Requirement Reference.

- Preconditions.

- Test Steps.

- Test Data.

- Expected Result.

- Actual Result.

- Pass/Fail.

- Defect Reference.

- Retest Status.

# 46. NON-FUNCTIONAL REQUIREMENTS

Status: Requirements Identified; Numeric Targets Pending

## 46.1 Performance

The system should provide responsive interaction for normal school operations.

Exact response-time targets must be defined after expected usage and infrastructure are assessed.

## 46.2 Scalability

The initial architecture remains a Modular Monolith.

Internal module boundaries should allow future scaling without requiring an early microservices split.

## 46.3 Reliability

- Proper error handling.

- Transaction consistency.

- Backup and recovery.

- Monitoring.

- Safe handling of failed operations.

## 46.4 Compatibility

The Administrative Website must support the approved browser and device range.

The exact browser and device support matrix remains pending.

## 46.5 Accessibility and Usability

The interface should provide:

- Consistent navigation.

- Readable information.

- Clear form labels.

- Understandable validation messages.

- Keyboard-accessible controls where applicable.

- Responsive layouts.

- Distinct status indicators.

Detailed accessibility targets require finalization.

## 46.6 Maintainability

- Modular backend structure.

- Consistent coding conventions.

- Documented APIs.

- Version-controlled changes.

- Automated tests.

- Environment-specific configuration.

# 47. IMPLEMENTATION PHASING

Status: Proposed Implementation Sequence; Approval Pending

Implementation should follow dependencies rather than developing isolated screens without their backend foundations.

## Phase 1 – Foundation

- Project repository and structure.

- Backend initialization.

- Database connection.

- Environment configuration.

- Authentication.

- Authorization foundation.

- Audit foundation.

- School data isolation.

## Phase 2 – Institutional and Identity Modules

- School Profile.

- Academic Session.

- User Management.

- Teacher and Staff records.

- Classes and Sections.

## Phase 3 – Academic Structure

- Subject allocation.

- Class Teacher allocation.

- Centralized Timetable Management.

- Student allocation.

- Attendance.

## Phase 4 – Academic Operations

- Digital Class Register.

- Homework.

- Teacher Assignments.

- Study Materials.

- Examination Management.

- Results Management.

## Phase 5 – Admissions and Student Administration

- Admissions.

- Student Profile creation.

- Admission conversion.

- Student records.

- Administrative operations.

## Phase 6 – Fees and Finance

- Fee Structure.

- Student Fee obligations.

- Fee Collection.

- Receipts.

- Pending and Overdue Fees.

- Concessions and Refunds.

- Expenses.

- Financial Reports.

## Phase 7 – Governance and Communication

- Approvals.

- Announcements.

- Notifications.

- Activity Logs.

- User and Permission Management completion.

## Phase 8 – Reporting and Configuration

- Reports & Analytics.

- School Settings.

- Backup oversight.

- Consolidated reporting.

## Phase 9 – Interface Completion

- Director interface.

- Administrator interface.

- Teacher interface.

- Dashboards.

- Navigation.

- Search.

- Top Bars.

- Responsive behaviour.

## Phase 10 – Integration and Release Readiness

- End-to-end testing.

- Security testing.

- Performance testing.

- Backup and recovery testing.

- Defect resolution.

- Documentation verification.

- Development handoff.

The final order may be adjusted according to implementation dependencies. No phase should bypass the approved authorization and data-ownership requirements.

# 48. TRACEABILITY AND CHANGE CONTROL

## 48.1 Requirement Identification

Each requirement should receive a unique identifier.

Suggested format:

- ARCH – Architecture

- ROLE – Role and permission

- NAV – Navigation

- DASH – Dashboard

- MOD – Module

- WF – Workflow

- DATA – Data

- API – Backend and API

- SEC – Security

- TEST – Testing

- OPS – Operations

Example: MOD-ADM-001.

## 48.2 Requirement Traceability

Each requirement should map to:

- Original approved decision or source.

- Document section.

- Module.

- Screen.

- Workflow.

- Data entity.

- API operation.

- Permission.

- Test case.

## 48.3 Change Control

When a new decision is approved:

1. Record the exact decision.

2. Identify affected modules.

3. Check for duplicate functionality.

4. Check for conflicting ownership.

5. Check for permission impact.

6. Check for workflow impact.

7. Update the relevant previous section.

8. Update the decision register.

9. Update the version history.

10. Preserve the earlier decision history.

An approved change must be added to the existing master document rather than being left only in a separate conversation.

# 49. DUPLICATION AND CONSISTENCY AUDIT

The following boundaries must be preserved in all later designs.

| Area | Authoritative Responsibility | Must Not Be Duplicated In |
| --- | --- | --- |
| Student Profile | Students | Admissions, Reports |
| Admission Application | Admissions | Students |
| Class and Section Structure | Classes & Sections | Student Management |
| Student Allocation | Classes & Sections | Student Profile |
| Teacher Staff Record | Teachers & Staff | User Management |
| Teacher Account | User Management | Staff Record |
| Timetable | Centralized Timetable Management | Teacher Dashboard, Staff Management |
| Student Attendance | Attendance Management | Dashboard, Reports |
| Daily Class Register | Digital Class Register | Homework, Attendance |
| Homework | Homework Management | Digital Class Register |
| Assignments | Teacher Assignment Workflow | Administrator Part B4 |
| Examination Schedule | Examination Management | Dashboard, Timetable |
| Results | Results Management | Academic Performance Summary |
| Fee Transactions | Fee Collection & Payments | Financial Reports |
| Receipts | Receipts Management | Payment Transaction Owner |
| Expenses | Expenses Management | Financial Reports |
| Approval Decisions | Approvals | Source Operational Modules |
| Announcements | Announcements | Notifications |
| Notifications | Notifications | Announcements |
| Audit History | Activity Logs | Recent Activities Dashboard Feed |
| Consolidated Reports | Reports & Analytics | Source Operational Modules |
| School Policy | School Settings | Individual Operating Modules |
| Backup Execution | Backend Infrastructure | School Settings Dashboard |

## 49.1 Specific Previously Approved Boundaries

- Administrator Part B4 remains excluded as a separate Assignment Management group.

- Teacher assignment functionality remains available within the Teacher workflow.

- Timetable Management remains centralized.

- E1 coordinates Teacher workload and responsibilities without taking ownership of timetable records.

- E4 coordinates timetable and duty information without creating a second timetable.

- E5 maintains staff activity and performance-related records without replacing Activity Logs.

- Part F consolidates and analyzes source-module data.

- G2 owns academic-session configuration; student allocation and promotion remain in their respective operational modules.

- G3 owns calendar and holiday configuration; daily school activity execution remains elsewhere.

- G4 owns authoritative policy parameters; operating modules apply them.

- G5 owns system preferences; it does not replace staff communication.

- G6 monitors backup and recovery status; backend infrastructure performs actual backup and restoration.

- Dashboards summarize source modules; they do not become separate operational databases.

## 49.2 Audit Procedure for Every New Module

Before approving a new feature, check:

1. Does the same function already exist?

2. Does another module already own the record?

3. Is this only a summary or shortcut?

4. Does it create a second data-entry path?

5. Does it create conflicting permissions?

6. Does it duplicate an existing workflow?

7. Does it affect the Consumer Phase integration boundary?

If duplication is found, resolve the ownership boundary before approval.

# 50. FINAL OPEN DECISION REGISTER

The following decisions remain open unless separately approved.

| ID | Decision Required | Status |
| --- | --- | --- |
| OD-01 | Administrator Navigation Option 7 – Fees & Finance | Approval Pending |
| OD-02 | Administrator Navigation Option 8 – Reports & Analytics | Approval Pending |
| OD-03 | Administrator Navigation Option 9 – Announcements | Approval Pending |
| OD-04 | Administrator Navigation Option 10 – Approvals | Approval Pending |
| OD-05 | Administrator Navigation Option 11 – User Management | Approval Pending |
| OD-06 | Administrator Navigation Option 12 – Activity Logs | Approval Pending |
| OD-07 | Administrator Navigation Option 13 – School Settings | Approval Pending |
| OD-08 | Administrator Top Bar | Approval Pending |
| OD-09 | Teacher Navigation, Dashboard and Top Bar | Approval Pending |
| OD-10 | Teacher attendance correction rights | Open Decision |
| OD-11 | Class Teacher vs subject Teacher register responsibility | Open Decision |
| OD-12 | Teacher marks entry and correction rights | Open Decision |
| OD-13 | Teacher result verification and publication rights | Open Decision |
| OD-14 | Approval authority by request category | Open Decision |
| OD-15 | Financial approval thresholds | Open Decision |
| OD-16 | Account creation and role-change authority | Open Decision |
| OD-17 | Account recovery and reactivation workflow | Open Decision |
| OD-18 | Detailed forms, fields and validation rules | Technical Finalization Pending |
| OD-19 | Timetable publication and substitution permissions | Approval Pending |
| OD-20 | Announcement acknowledgement and comment requirements | Open Decision |
| OD-21 | Final logical database schema and ERD | Technical Finalization Pending |
| OD-22 | Exact REST API contracts | Technical Finalization Pending |
| OD-23 | Backup retention and recovery targets | Technical Finalization Pending |
| OD-24 | Performance and availability targets | Technical Finalization Pending |
| OD-25 | Browser, device and accessibility targets | Technical Finalization Pending |
| OD-26 | File storage provider and file restrictions | Technical Finalization Pending |
| OD-27 | Data retention and archival policies | Open Decision |
| OD-28 | Final test cases and acceptance thresholds | Technical Finalization Pending |

No item in this register may be silently marked Approved.

# 51. FINAL PRODUCER PHASE DOCUMENTATION CHECKLIST

## 51.1 Approved Planning Baseline

- [x] Two-product architecture.

- [x] Shared backend and centralized database.

- [x] Selected technology stack.

- [x] Modular Monolith baseline.

- [x] Director, Administrator and Teacher role structure.

- [x] Director navigation and dashboard.

- [x] Administrator functional Parts A–G.

- [x] Administrator Dashboard A–J.

- [x] Administrator Navigation Options 1–6.

- [x] Centralized Timetable Management high-level scope.

- [x] Core data ownership and no-duplication principles.

## 51.2 Remaining Product Decisions

- [ ] Administrator Navigation Options 7–13.

- [ ] Administrator Top Bar.

- [ ] Teacher interface.

- [ ] Teacher action-level permissions.

- [ ] Approval routing and thresholds.

- [ ] Remaining school-specific operational policies.

## 51.3 Detailed Technical Documentation

- [ ] Complete screen inventory.

- [ ] Field-level data dictionary.

- [ ] Logical ER Diagram.

- [ ] Physical database schema.

- [ ] API endpoint contracts.

- [ ] Authentication and authorization matrix.

- [ ] Complete state-transition specifications.

- [ ] File storage specification.

- [ ] Backup and recovery specification.

- [ ] Operational and deployment specification.

## 51.4 Quality and Handoff

- [ ] Requirement traceability matrix.

- [ ] Complete test-case catalogue.

- [ ] Acceptance criteria.

- [ ] Security verification plan.

- [ ] Integration testing plan.

- [ ] Performance testing plan.

- [ ] Recovery testing plan.

- [ ] Final duplication audit.

- [ ] Development handoff package.

# 52. PRODUCER PHASE DOCUMENTATION COMPLETION CRITERIA

The Producer Phase documentation may be declared complete for development handoff only when all of the following conditions are met:

1. Every required navigation option has an explicit status.

2. Every role has a finalized responsibility and permission definition.

3. Every dashboard and module has a documented purpose and ownership boundary.

4. Every important workflow has defined steps and state transitions.

5. Every consequential action has a defined authorization rule.

6. Every authoritative record has one identified owner.

7. Database entities, relationships, constraints and history requirements are documented.

8. API contracts are defined.

9. Security and privacy requirements are specified.

10. File handling and backup/recovery requirements are specified.

11. Test cases are mapped to requirements.

12. Acceptance criteria are defined.

13. Open decisions are approved, revised or explicitly deferred.

14. Cross-module duplication and conflicting permissions have been audited.

15. The final document and version history reflect all approved decisions.

A section being written does not mean its underlying technical deliverables have been implemented or validated.

# 53. DEVELOPMENT HANDOFF PACKAGE

The final Producer Phase handoff package must contain:

1. Approved Master Project Planning and Decision Document.

2. Approved Product Requirements Document.

3. Director, Administrator and Teacher navigation specifications.

4. Dashboard specifications.

5. Module and screen inventory.

6. Field-level form specifications.

7. End-to-end workflow documentation.

8. State-transition tables.

9. Final action-level permission matrix.

10. Approval routing matrix.

11. Logical ER Diagram.

12. Data dictionary.

13. Physical database schema and migration plan.

14. REST API contract and examples.

15. Authentication and security specification.

16. File storage specification.

17. Backup and recovery plan.

18. Requirement traceability matrix.

19. Test-case catalogue.

20. Acceptance criteria.

21. Duplication and consistency audit.

22. Open-risk and decision register.

23. Version history and change log.

The development team should use this approved package as the authoritative implementation reference.

Google AI Studio or other development tools may be used, but implementation prompts must be generated from approved requirements and technical specifications.

# 54. FINAL CONSISTENCY AND SCOPE STATEMENT

This extension does not replace or reverse the decisions already recorded in Version 1.5.

It expands the remaining planning work while preserving:

- The two-product structure.

- One shared backend ecosystem.

- One centralized database.

- The Director, Administrator and Teacher role model.

- Approved Director and Administrator responsibilities.

- Existing approved functional modules.

- Centralized Timetable Management.

- One authoritative owner per record.

- Server-side access control.

- Traceable operational workflows.

Proposed screens and workflows must receive approval before becoming final requirements.

Technical specifications must be validated before implementation.

No new module should be introduced if it duplicates an existing approved responsibility.

# 55. FINAL DOCUMENTATION STATUS

Version 1.6 is an extension of Version 1.5 and is intended to establish a detailed planning and development specification for the remaining Producer Phase work.

It documents the proposed remaining navigation, Teacher interface, timetable workflows, business processes, permissions framework, data architecture, API requirements, security, testing, operations and development handoff criteria.

However, this document alone does not certify that the Producer Phase is 100% finalized.

Final completion requires:

- User approval of all pending product decisions.

- Technical finalization of database and API specifications.

- Completion of detailed screen and workflow specifications.

- Completion of testing and acceptance documentation.

- A final consistency and duplication audit.

Core Project Principle

TWO PRODUCTS

ONE SHARED BACKEND ECOSYSTEM

ONE CENTRALIZED DATABASE

ONE AUTHORITATIVE OWNER PER RECORD

ROLE-BASED ACCESS CONTROL

AUDITABLE WORKFLOWS

CONTROLLED APPROVALS

TRACEABLE DATA AND OPERATIONS

End of Version 1.6 historical content; Version 1.7 implementation-ready Producer extension continues below

# 56. VERSION 1.7 PRODUCER IMPLEMENTATION BASELINE

This extension converts the approved Producer Phase product documentation into a build-oriented contract. It defines route ownership, screen identifiers, API dependencies, validation and acceptance rules. It does not create new school policy; configurable values remain configuration inputs.

| Area | Implementation baseline | Owner |
| --- | --- | --- |
| Administrative Website | Next.js, React and TypeScript client using the shared REST backend | Website application |
| Backend integration | Versioned REST APIs, server-side authorization and audit events | Shared backend |
| Source records | One authoritative module per operational record | Owning domain module |
| Real-time updates | WebSockets for notifications, status refresh and approved communication | Shared communication gateway |
| Files | Controlled object storage references with scanning and access checks | Shared file service |

# 57. ADMINISTRATOR WEBSITE SCREEN AND ROUTE CONTRACT

| Screen ID | Route | Primary source | Main actions | Permission gate |
| --- | --- | --- | --- | --- |
| ADM-DASH | /admin/dashboard | Dashboard aggregation | View cards, open source modules | Administrator/Director |
| ADM-STU | /admin/students | Students | Create, view, update, verify, archive | Administrator/Director |
| ADM-STAFF | /admin/teachers-staff | Teachers & Staff | Manage records, assignments, leave | Administrator/Director |
| ADM-ADM | /admin/admissions | Admissions | Create, verify, decide, convert | Administrator/Director |
| ADM-CLS | /admin/classes-sections | Classes & Sections | Manage structure, allocation, promotion | Administrator/Director |
| ADM-ACA | /admin/academic | Academic domains | Attendance, register, homework, exams, results | Scoped role action |
| ADM-FIN | /admin/fees-finance | Fees & Finance | Fees, payments, receipts, expenses | Administrator/Director |
| ADM-REP | /admin/reports | Reports & Analytics | Generate, view, export | Authorized role |
| ADM-ANN | /admin/announcements | Announcements | Draft, publish, archive | Authorized publisher |
| ADM-APR | /admin/approvals | Approvals | Review, approve, reject, history | Assigned approver |
| ADM-USR | /admin/users | Identity/User Management | Accounts, scopes, lifecycle | Authorized account manager |
| ADM-AUD | /admin/activity-logs | Activity Logs | Search and inspect audit events | Authorized audit viewer |
| ADM-SET | /admin/settings | School Settings | Profile, session, policy, preferences | Authorized settings manager |
| ADM-COM | /admin/communications | Communication service | Conversation routing, messages, call requests | Authorized staff |

Every route is a view into an authoritative domain. A route may aggregate data, but it must not silently create an alternate record owner.

# 58. PRODUCER FORMS, VALIDATION AND STATE CONTRACTS

| Domain | Required validation | State transitions | Audit event |
| --- | --- | --- | --- |
| Admissions | Required applicant data, duplicate profile check, document rules | Draft → Submitted → Under Review → Approved/Rejected/Withdrawn | Admission decision/conversion |
| Attendance | Assigned scope, valid date, allowed statuses, one record per student/date | Open → Submitted → Correction Requested → Corrected | Attendance create/correct |
| Examinations | Session, class, subject, date/time conflict checks | Draft → Scheduled → Published → Revised/Archived | Schedule publish/revise |
| Results | Student/exam linkage, valid marks, verification rule | Draft → Entered → Verified → Published → Corrected | Result verify/publish/correct |
| Fees | Amount, currency, reference uniqueness, provider confirmation | Pending → Successful/Failed/Cancelled/Refunded | Payment/receipt/refund |
| Announcements | Title, audience, content, publication time | Draft → Scheduled → Published → Expired/Archived | Announcement publish |
| Approvals | Requester, category, source link and decision rule | Pending → Approved/Rejected/Returned | Approval decision |
| Communication | Participant scope, content safety, attachment scan | Open → Active → Resolved/Closed/Archived | Message/call event |

# 59. PRODUCER ACTION-LEVEL ENFORCEMENT

| Action | Director | Administrator | Teacher | Enforcement rule |
| --- | --- | --- | --- | --- |
| View school summary | Allow | Allow | Assigned scope | Backend scope check |
| Create/update student profile | Allow | Allow | No | Role plus school context |
| Manage admissions | Allow | Allow | No | Role plus workflow state |
| Record attendance | Allow | Allow | Assigned scope | Class/section/date scope |
| Correct attendance | Allow with audit | Allow with audit | Configured scope | Correction workflow |
| Publish examination schedule | Allow | Allow | No | Publication permission |
| Publish results | Authorized | Authorized | No by default | Verified result state |
| Collect fees | Authorized | Authorized | No | Financial permission and idempotency |
| Approve request | Configured authority | Configured authority | No | Category/threshold rule |
| Manage users | Governance authority | Authorized subset | No | Account-manager permission |
| View audit logs | Allow | Authorized | Own/assigned view | Audit viewer permission |
| Manage communication | Authorized | Authorized | Assigned conversations | Participant and moderation scope |

The UI may hide unavailable actions, but the API must independently enforce every action, record scope, workflow state and account status.

# 60. PRODUCER API DEPENDENCY MAP

| Screen/domain | Required API groups | Write operations |
| --- | --- | --- |
| Students | /v1/students, /v1/guardians, /v1/student-documents | Create/update/verify/archive |
| Admissions | /v1/admissions, /v1/admission-documents, /v1/student-conversions | Submit/review/decide/convert |
| Classes | /v1/classes, /v1/sections, /v1/allocations, /v1/promotions | Create/allocate/transfer/promote |
| Academic | /v1/attendance, /v1/class-register, /v1/homework, /v1/examinations, /v1/results | Create/update/verify/publish |
| Finance | /v1/fees, /v1/payments, /v1/receipts, /v1/refunds, /v1/expenses | Collect/confirm/refund/approve |
| Governance | /v1/approvals, /v1/announcements, /v1/notifications, /v1/audit-events | Decide/publish/acknowledge/audit |
| Communication | /v1/conversations, /v1/messages, /v1/calls | Route/send/assign/close |

# 61. PRODUCER ACCEPTANCE GATES

- Every screen has a stable identifier, route, owner module and API dependency.

- Every write action has validation, authorization, conflict handling and audit behavior.

- Every published record has a controlled publication state and revision history.

- Every dashboard value is sourced from an authoritative module.

- Every role restriction is tested at API level, not only in the interface.

- Every cross-module link uses stable identifiers and preserves source ownership.

- Every file upload is scanned, access-controlled and linked to an authoritative record.

- Every communication action is participant-scoped, moderated where required and auditable.

# 62. PRODUCER IMPLEMENTATION HANDOFF STATUS

Producer product scope and implementation contract are complete for development handoff. Engineering must still create the actual code, migrations, deployed environments and executed test evidence according to the shared backend specification.

Document End - Producer Phase Version 1.7
