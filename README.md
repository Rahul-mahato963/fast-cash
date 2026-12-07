<div align="center">
🔐 SecureLoan (LoanFlow)

A secure digital loan application portal — powered by Payload CMS

From KYC verification to disbursal and repayments, all in one transparent flow.

<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/2bdd0ccd-5dfa-417e-b3c1-86dc4009b91d" />

<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/0d144ed3-5c0b-4cd6-8b50-a8a905349a7b" />


<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/4fb793b1-ff8c-4181-bc74-d5b6ff5e1e21" />


🚀 Live Demo · 🐛 Report Bug · ✨ Request Feature

</div>

📋 About The Project

LoanFlow is a full-stack digital loan portal that takes an applicant from identity verification through loan approval and repayment tracking. Built on Payload CMS, it turns structured content collections into a polished, applicant-facing web app — with a built-in admin panel for loan officers to review applications, set rates, and manage repayments.

The core idea: KYC-first, transparent status tracking. No loan file opens until identity and income details are verified, and applicants can see exactly where their application stands — Draft → Submitted → Review → Approval → Disbursal → Closure.

✨ Features


🪪 KYC Verification — applicants complete identity and income details before any loan file is opened
📝 Loan Application Flow — apply for Personal, Home, Auto, or Business loans with different tenures and rates
📊 Transparent Status Tracking — clear visibility into Draft, Submitted, Review, Approval, Disbursal, and Closure stages
💳 Repayments Dashboard — track and manage loan repayments in one place
👩‍💼 Officer/Admin Panel — Payload-powered admin view where loan officers can add notes, set interest rates, and manage repayments
🔐 Authentication — secure login & registration for applicants
⚡ Fast Turnaround — 24-hour approval window on eligible applications


Loan Types Supported

Loan TypeTenureStarting RatePersonal LoanUp to 6 months10.75%Home LoanUp to 18 months8.95%Auto LoanUp to 12 months9.50%Business LoanUp to 24 months13.25%

🖼️ Screenshots
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/c06a4de9-98b8-4b3e-b8dc-0d649efeeb56" />

<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/e7551716-948d-4afd-bff6-d7719d434d7d" />

<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/8d08299d-e615-4a9c-a410-3cae8acdb4a3" />

🛠️ Tech Stack

CMS / Backend: Payload CMS 3
Framework: Next.js
Language: TypeScript
Database: PostgreSQL
Deployment: Vercel or a Node.js container


The app uses PostgreSQL through Payload's Postgres adapter. Keep schema updates in migrations for deployed environments.



🚀 Getting Started

Prerequisites


Node.js 18+
A PostgreSQL connection string configured as `DATABASE_URL`


Installation


Clone the repo


bash   git clone https://github.com/Rahul-mahato963/SecureLoan.git
   cd SecureLoan


Install dependencies


bash   npm install


Set up environment variables — create a .env file:


Copy `.env.example` to `.env` for local development, then set `DATABASE_URL`, `PAYLOAD_SECRET`, Cloudinary credentials, `OFFICER_REGISTRATION_TOKEN`, `ADMIN_SETUP_TOKEN`, and `NEXT_PUBLIC_SITE_URL`.


Run the development server


bash   npm run dev


Open http://localhost:3000 for the applicant portal, and http://localhost:3000/admin for the Payload admin panel 🎉


📁 Application Flow

Register/Login → KYC Verification → Apply for Loan → Under Review
       → Approval → Disbursal → Repayments → Closure

🌐 Deployment

For deployment, configure the environment variables from `.env.example` in your hosting provider. Apply pending Payload migrations with `npm run payload -- migrate` before serving traffic. The repository's local `.env` is ignored by Git and is not uploaded during deployment.

Show Image

🤝 Contributing

Contributions are welcome! Feel free to open an issue or submit a PR.


Fork the project
Create your feature branch (git checkout -b feature/AmazingFeature)
Commit your changes (git commit -m 'Add some AmazingFeature')
Push to the branch (git push origin feature/AmazingFeature)
Open a Pull Request


📄 License

Distributed under the MIT License. See LICENSE for more information.

📬 Contact

Rahul Mahato


GitHub: @Rahul-mahato963
Live Project: secure-loan.vercel.app


<!-- Add your LinkedIn and email here so recruiters can reach you directly, e.g.:
- LinkedIn: [linkedin.com/in/your-profile](https://linkedin.com)
- Email: your.email@example.com
-->

<div align="center">
⭐️ If you found this project interesting, consider giving it a star!
</div>
