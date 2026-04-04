import type { Prompt, Category } from '@/types'

export const categories: Category[] = [
  { name: 'Marketing', icon: '📣', description: 'Content, copywriting, social media, SEO' },
  { name: 'Sales', icon: '💼', description: 'Outreach, follow-up, proposal, objection handling' },
  { name: 'Operations', icon: '⚙️', description: 'SOP, process, automation, reporting' },
  { name: 'Product', icon: '🛠️', description: 'Research, PRD, feature spec, user story' },
  { name: 'Finance', icon: '💰', description: 'Budgeting, forecasting, analysis' },
  { name: 'HR & People', icon: '👥', description: 'Hiring, onboarding, performance review' },
  { name: 'Customer Support', icon: '🎧', description: 'Response template, FAQ, escalation' },
  { name: 'Strategy', icon: '🎯', description: 'Planning, analysis, decision-making' },
]

export const prompts: Prompt[] = [
  {
    id: '1',
    title: 'Email Marketing Campaign Generator',
    description: 'Buat rangkaian email marketing yang persuasif untuk campaign produk atau jasa kamu. Cocok untuk launch, promo, dan nurturing.',
    slug: 'email-marketing-campaign-generator',
    categories: ['Marketing'],
    tags: ['email', 'marketing', 'campaign', 'copywriting', 'nurturing'],
    toolCompatibility: [
      { tool: 'Claude', status: 'best' },
      { tool: 'ChatGPT', status: 'works' },
      { tool: 'Gemini', status: 'works' },
    ],
    // [DIUPDATE] Tambah youtubeUrl & mermaidChart agar fitur Video/Flowchart bisa ditest (PRD §5.2)
    youtubeUrl: 'https://www.youtube.com/watch?v=NHopP1M5NGs',
    mermaidChart: `graph TD
    A[🎯 Tentukan Campaign Goal] --> B[Identifikasi Target Audiens]
    B --> C[Tulis Email 1: Problem Awareness]
    C --> D[Tulis Email 2: Solution Reveal]
    D --> E[Tulis Email 3: Offer + CTA]
    E --> F{A/B Test Subject Line?}
    F -->|Ya| G[Test 2 Variasi]
    G --> H[Pilih Pemenang]
    H --> I[🚀 Kirim & Monitor]
    F -->|Tidak| I
    I --> J[Analisa Open Rate & CTR]
    J --> K{Perlu Optimasi?}
    K -->|Ya| C
    K -->|Tidak| L[✅ Campaign Selesai]`,
    currentVersion: 2,
    versions: [
      {
        id: 'v1-1',
        promptId: '1',
        versionNumber: 1,
        promptText: `Kamu adalah copywriter email marketing berpengalaman. Buat 3 email untuk campaign [NAMA PRODUK/JASA] dengan struktur:\n\n1. Email 1 - Problem Awareness: Sentuh pain point [TARGET AUDIENS]\n2. Email 2 - Solution Reveal: Perkenalkan produk sebagai solusi\n3. Email 3 - Offer + CTA: Buat penawaran menarik dengan urgensi\n\nTone: [FORMAL/CASUAL]\nTarget Audiens: [DESKRIPSI TARGET]\nUSP Produk: [KEUNGGULAN UTAMA]`,
        exampleInput: 'Produk: Kursus Digital Marketing Online\nTarget: Pemilik UMKM 25-40 tahun\nTone: Casual tapi profesional\nUSP: Belajar 2 jam/hari, langsung praktik',
        exampleOutput: 'Email 1 (Problem): "Bro, kenalin aku...\n[Konten email lengkap tentang pain point UMKM yang struggling dengan digital marketing]"',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-15',
        lastTestedModel: 'Claude Sonnet 3.7',
        createdAt: '2026-03-15T10:00:00Z',
      },
      {
        id: 'v2-1',
        promptId: '1',
        versionNumber: 2,
        promptText: `Kamu adalah senior email copywriter dengan track record konversi tinggi. Buat sequence email untuk campaign [NAMA PRODUK/JASA].\n\nParameter:\n- Target Audiens: [DESKRIPSI TARGET]\n- Tone: [FORMAL/CASUAL/FRIENDLY]\n- USP Produk: [KEUNGGULAN UTAMA]\n- Durasi Campaign: [JUMLAH HARI]\n\nBuat [JUMLAH] email dengan struktur:\n1. Hook kuat di subject line (gunakan angka, pertanyaan, atau FOMO)\n2. Opening yang personal dan relevan\n3. Body yang storytelling-driven\n4. CTA yang jelas dan spesifik\n\nFormat output: Subject Line | Preview Text | Body email`,
        exampleInput: 'Produk: Aplikasi manajemen keuangan UMKM\nTarget: Owner cafe & restoran\nTone: Friendly, seperti teman bisnis\nUSP: Auto laporan keuangan real-time, integrasi POS\nDurasi: 5 hari (5 email)',
        exampleOutput: 'Email 1:\nSubject: "Cafe-mu rugi Rp 2jt/bulan karena ini 😱"\nPreview: "99% owner nggak sadar sampai terlambat..."\nBody: [Konten lengkap]',
        changelog: 'Tambah parameter durasi campaign dan format output yang lebih terstruktur',
        lastTestedDate: '2026-03-28',
        lastTestedModel: 'Claude Sonnet 4',
        createdAt: '2026-03-28T10:00:00Z',
      },
    ],
    copyCount: 142,
    viewCount: 389,
    createdAt: '2026-03-15T10:00:00Z',
    updatedAt: '2026-03-28T10:00:00Z',
  },
  {
    id: '2',
    title: 'Cold Outreach LinkedIn Message',
    description: 'Pesan LinkedIn yang personalized untuk prospecting B2B. Formula yang sudah terbukti meningkatkan acceptance rate dan reply rate.',
    slug: 'cold-outreach-linkedin',
    categories: ['Sales'],
    tags: ['linkedin', 'outreach', 'B2B', 'prospecting', 'cold message'],
    toolCompatibility: [
      { tool: 'ChatGPT', status: 'best' },
      { tool: 'Claude', status: 'works' },
      { tool: 'Gemini', status: 'limited' },
    ],
    youtubeUrl: null,
    mermaidChart: null,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-2',
        promptId: '2',
        versionNumber: 1,
        promptText: `Kamu adalah sales expert B2B dengan spesialisasi LinkedIn outreach. Buat 3 variasi pesan LinkedIn untuk [NAMA PROSPEK] yang bekerja sebagai [JABATAN] di [NAMA PERUSAHAAN].\n\nKonteks:\n- Produk/Jasa yang ditawarkan: [DESKRIPSI PRODUK]\n- Pain point yang relevan: [MASALAH YANG DIALAMI TARGET]\n- Koneksi/trigger: [ALASAN RELEVANT - contoh: baru posting tentang X, company baru fundraising, dll]\n\nSetiap pesan maksimal 300 karakter. Hindari:\n- Langsung jualan di pesan pertama\n- Template yang terasa generic\n- Kalimat pembuka klise\n\nFokus pada: genuine curiosity + value-first approach`,
        exampleInput: 'Prospek: Budi Santoso, Head of Marketing di Tokopedia\nProduk: Tool analytics media sosial untuk e-commerce\nPain point: Data scattered di banyak platform\nTrigger: Baru post tentang tantangan data-driven marketing',
        exampleOutput: 'Variasi 1: "Budi, noticed your post about data challenges in performance marketing – we\'ve helped 3 unicorn e-commerce solve the exact same problem. Worth a quick chat?" \n\nVariasi 2: [dst]',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-20',
        lastTestedModel: 'GPT-4o',
        createdAt: '2026-03-20T10:00:00Z',
      },
    ],
    copyCount: 98,
    viewCount: 256,
    createdAt: '2026-03-20T10:00:00Z',
    updatedAt: '2026-03-20T10:00:00Z',
  },
  {
    id: '3',
    title: 'SOP Generator untuk Tim',
    description: 'Ubah deskripsi proses kerja jadi SOP yang terstruktur, jelas, dan bisa langsung dipakai tim. Lengkap dengan checklist dan decision point.',
    slug: 'sop-generator',
    categories: ['Operations'],
    tags: ['SOP', 'proses', 'dokumentasi', 'tim', 'operasional'],
    toolCompatibility: [
      { tool: 'Claude', status: 'best' },
      { tool: 'ChatGPT', status: 'works' },
      { tool: 'Gemini', status: 'works' },
      { tool: 'Perplexity', status: 'limited' },
    ],
    youtubeUrl: null,
    // [DIUPDATE] Tambah mermaidChart untuk SOP Generator (PRD §5.2 - Flowchart)
    mermaidChart: `graph TD
    A[📋 Terima Request SOP] --> B[Interview PIC Proses]
    B --> C{Info sudah cukup?}
    C -->|Belum| D[Request Info Tambahan]
    D --> B
    C -->|Ya| E[Buat Draft SOP]
    E --> F[Review Bersama Tim]
    F --> G{Ada Revisi?}
    G -->|Ya| H[Update Draft]
    H --> F
    G -->|Tidak| I[Finalisasi & Format Dokumen]
    I --> J[Distribusi ke Tim]
    J --> K[Training & Sosialisasi]
    K --> L[✅ SOP Live & Monitoring]`,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-3',
        promptId: '3',
        versionNumber: 1,
        promptText: `Kamu adalah operations consultant berpengalaman. Buat SOP (Standard Operating Procedure) profesional berdasarkan deskripsi proses berikut.\n\nProses yang perlu di-SOP-kan: [DESKRIPSI PROSES]\nDepartemen/Tim: [NAMA TIM]\nPIC Utama: [JABATAN YANG BERTANGGUNG JAWAB]\nFrekuensi: [HARIAN/MINGGUAN/BULANAN/PER EVENT]\n\nFormat SOP:\n1. Tujuan & Ruang Lingkup\n2. Definisi & Istilah\n3. Langkah-langkah (numbered, actionable)\n4. Checklist verifikasi\n5. Penanganan kondisi khusus/error\n6. Kontak & Eskalasi\n\nGunakan bahasa yang jelas, hindari jargon, dan pastikan bisa dipahami oleh anggota tim baru.`,
        exampleInput: 'Proses: Onboarding klien baru untuk jasa social media management\nTim: Account Management\nPIC: Account Manager\nFrekuensi: Per klien baru',
        exampleOutput: 'SOP ONBOARDING KLIEN BARU - SOCIAL MEDIA MANAGEMENT\nVersi: 1.0 | Tanggal: [date]\n\n1. TUJUAN\nMemastikan setiap klien baru mendapatkan pengalaman onboarding yang smooth dan tim memiliki semua informasi yang dibutuhkan dalam 7 hari pertama...',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-18',
        lastTestedModel: 'Claude Sonnet 4',
        createdAt: '2026-03-18T10:00:00Z',
      },
    ],
    copyCount: 76,
    viewCount: 198,
    createdAt: '2026-03-18T10:00:00Z',
    updatedAt: '2026-03-18T10:00:00Z',
  },
  {
    id: '4',
    title: 'PRD Writer — Product Requirements Document',
    description: 'Buat PRD yang komprehensif dari brief produk. Cocok untuk founder, PM, dan developer yang butuh dokumentasi produk yang well-structured.',
    slug: 'prd-writer',
    categories: ['Product'],
    tags: ['PRD', 'product', 'requirements', 'documentation', 'PM', 'founder'],
    toolCompatibility: [
      { tool: 'Claude', status: 'best' },
      { tool: 'ChatGPT', status: 'works' },
      { tool: 'Gemini', status: 'works' },
    ],
    // [DIUPDATE] Tambah youtubeUrl & mermaidChart untuk PRD Writer (PRD §5.2)
    youtubeUrl: 'https://www.youtube.com/watch?v=dFpuCJG9vhg',
    mermaidChart: `graph LR
    A[💡 Product Idea] --> B[User Research]
    B --> C[Define Problem Statement]
    C --> D[Tulis PRD Draft]
    D --> E{Stakeholder Review}
    E -->|Revisi| D
    E -->|Approved| F[Engineering Handoff]
    F --> G[Sprint Planning]
    G --> H[🚀 Development Start]`,
    currentVersion: 2,
    versions: [
      {
        id: 'v1-4',
        promptId: '4',
        versionNumber: 1,
        promptText: `Buat PRD lengkap untuk fitur/produk berikut:\nNama: [NAMA FITUR/PRODUK]\nKonteks: [LATAR BELAKANG SINGKAT]`,
        exampleInput: 'Fitur: Notifikasi real-time untuk e-commerce',
        exampleOutput: 'PRD: Real-time Notification System...',
        changelog: 'Initial draft',
        lastTestedDate: '2026-02-10',
        lastTestedModel: 'GPT-4',
        createdAt: '2026-02-10T10:00:00Z',
      },
      {
        id: 'v2-4',
        promptId: '4',
        versionNumber: 2,
        promptText: `Kamu adalah Senior Product Manager dengan pengalaman 10 tahun di tech startup. Buat PRD (Product Requirements Document) yang comprehensive untuk:\n\nProduk/Fitur: [NAMA PRODUK/FITUR]\nProblem Statement: [MASALAH YANG DISELESAIKAN]\nTarget User: [SIAPA USER-NYA]\nSukses Metrics: [BAGAIMANA MENGUKUR KEBERHASILAN]\nTimeline Target: [KAPAN HARUS SELESAI]\n\nStruktur PRD:\n1. Overview & Executive Summary\n2. Problem Statement\n3. Goals & Non-Goals\n4. User Stories (format: Sebagai [USER], saya ingin [AKSI], sehingga [MANFAAT])\n5. Functional Requirements (Must Have / Should Have / Nice to Have)\n6. Non-Functional Requirements\n7. User Flows (step-by-step)\n8. Out of Scope\n9. Success Metrics & KPI\n10. Open Questions\n\nBuat sedetail mungkin, gunakan tabel dan bullet points untuk readability.`,
        exampleInput: 'Produk: Fitur "Quick Reply Template" untuk aplikasi customer support\nProblem: CS agent buang banyak waktu ngetik respons yang sama berulang kali\nTarget User: Customer Service Agent & CS Manager\nMetrics: Reduce avg response time dari 5 menit ke 2 menit\nTimeline: Q2 2026',
        exampleOutput: '# PRD: Quick Reply Template Feature\n**Version:** 1.0 | **Status:** Draft\n\n## 1. Overview\nFitur Quick Reply Template memungkinkan CS Agent untuk...',
        changelog: 'Struktur PRD diperluas, tambah section Non-Goals, Out of Scope, dan Open Questions',
        lastTestedDate: '2026-03-25',
        lastTestedModel: 'Claude Sonnet 4',
        createdAt: '2026-03-25T10:00:00Z',
      },
    ],
    copyCount: 115,
    viewCount: 312,
    createdAt: '2026-02-10T10:00:00Z',
    updatedAt: '2026-03-25T10:00:00Z',
  },
  {
    id: '5',
    title: 'Job Description Generator',
    description: 'Buat job description yang menarik dan attract kandidat yang tepat. Termasuk culture fit indicators dan format yang ATS-friendly.',
    slug: 'job-description-generator',
    categories: ['HR & People'],
    tags: ['hiring', 'recruitment', 'job description', 'HR', 'talent acquisition'],
    toolCompatibility: [
      { tool: 'ChatGPT', status: 'best' },
      { tool: 'Claude', status: 'best' },
      { tool: 'Gemini', status: 'works' },
    ],
    youtubeUrl: null,
    mermaidChart: null,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-5',
        promptId: '5',
        versionNumber: 1,
        promptText: `Kamu adalah HR specialist yang ahli di employer branding dan talent acquisition. Buat job description yang compelling untuk posisi berikut:\n\nPosisi: [NAMA POSISI]\nDepartemen: [NAMA DEPARTEMEN]\nLevel: [JUNIOR/MID/SENIOR/LEAD]\nTipe: [FULL-TIME/PART-TIME/KONTRAK/FREELANCE]\nIndustri: [INDUSTRI PERUSAHAAN]\nCulture/Values: [NILAI PERUSAHAAN]\nGaji Range: [RANGE GAJI - jika mau dicantumkan]\n\nResponsibilities: [LIST TANGGUNG JAWAB UTAMA]\nRequirements: [KUALIFIKASI YANG DIBUTUHKAN]\nBonus Points: [NICE TO HAVE]\n\nBuat JD yang:\n- Engaging, bukan boring/generic\n- Inclusive language (hindari bias gender)\n- Clear value proposition untuk kandidat\n- ATS-friendly dengan keywords yang relevan\n- Panjang ideal: 400-600 kata`,
        exampleInput: 'Posisi: Performance Marketing Manager\nLevel: Senior\nIndustri: E-commerce startup\nCulture: Fast-paced, data-driven, ownership mindset\nResponsibilities: Kelola budget iklan Meta & Google, optimasi ROAS, lead tim 3 orang',
        exampleOutput: '## Performance Marketing Manager — Drive Growth, Own Your Numbers\n\nKamu bukan type yang senang kerja dalam kotak. Kamu suka angka, tapi lebih suka mengubah angka itu jadi pertumbuhan nyata...',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-22',
        lastTestedModel: 'GPT-4o',
        createdAt: '2026-03-22T10:00:00Z',
      },
    ],
    copyCount: 63,
    viewCount: 178,
    createdAt: '2026-03-22T10:00:00Z',
    updatedAt: '2026-03-22T10:00:00Z',
  },
  {
    id: '6',
    title: 'Customer Complaint Handler',
    description: 'Respons keluhan pelanggan dengan empati dan solusi yang tepat. Template yang bisa diadaptasi untuk berbagai jenis komplain.',
    slug: 'customer-complaint-handler',
    categories: ['Customer Support'],
    tags: ['complaint', 'customer service', 'empathy', 'resolution', 'template'],
    toolCompatibility: [
      { tool: 'Claude', status: 'best' },
      { tool: 'ChatGPT', status: 'works' },
      { tool: 'Gemini', status: 'works' },
    ],
    youtubeUrl: null,
    mermaidChart: null,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-6',
        promptId: '6',
        versionNumber: 1,
        promptText: `Kamu adalah customer service expert yang spesialis dalam complaint resolution dan customer retention. Buat respons untuk keluhan pelanggan berikut:\n\nKeluhan Pelanggan: [ISI KELUHAN]\nChannel: [EMAIL/CHAT/SOSMED]\nStatus Order/Transaksi: [STATUS JIKA RELEVAN]\nKebijakan yang Berlaku: [KEBIJAKAN PERUSAHAAN JIKA ADA]\nTone Perusahaan: [FORMAL/SEMI-FORMAL/FRIENDLY]\n\nRespons harus:\n1. Acknowledge & empathy (jangan defensive)\n2. Klarifikasi masalah jika perlu\n3. Solusi konkret + timeline yang jelas\n4. Apresiasi kesabaran pelanggan\n5. Follow-up action yang jelas\n\nHindari: janji kosong, bahasa robot, atau menyalahkan sistem.`,
        exampleInput: 'Keluhan: Pesanan sudah 7 hari belum sampai, padahal estimasi 3-5 hari. Sudah chat 2x tapi tidak ada update\nChannel: Instagram DM\nTone: Friendly dan personal',
        exampleOutput: 'Halo Kak [Nama]! 👋\n\nPertama-tama, kami minta maaf banget atas pengalaman yang kurang nyaman ini. Sudah 7 hari nunggu dan belum dapat update yang jelas — itu nggak OK dari kami...',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-19',
        lastTestedModel: 'Claude Sonnet 4',
        createdAt: '2026-03-19T10:00:00Z',
      },
    ],
    copyCount: 89,
    viewCount: 234,
    createdAt: '2026-03-19T10:00:00Z',
    updatedAt: '2026-03-19T10:00:00Z',
  },
  {
    id: '7',
    title: 'Competitive Analysis Framework',
    description: 'Analisis kompetitor secara mendalam dengan framework yang terstruktur. Identify gaps, positioning, dan peluang strategis untuk bisnis kamu.',
    slug: 'competitive-analysis-framework',
    categories: ['Strategy', 'Marketing'],
    tags: ['competitive analysis', 'strategy', 'market research', 'positioning', 'SWOT'],
    toolCompatibility: [
      { tool: 'Perplexity', status: 'best' },
      { tool: 'Claude', status: 'works' },
      { tool: 'ChatGPT', status: 'works' },
      { tool: 'Gemini', status: 'works' },
    ],
    youtubeUrl: null,
    mermaidChart: null,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-7',
        promptId: '7',
        versionNumber: 1,
        promptText: `Kamu adalah strategic consultant dengan spesialisasi competitive intelligence. Lakukan analisis kompetitif mendalam untuk:\n\nBisnis Kami: [NAMA & DESKRIPSI BISNIS]\nKompetitor yang Dianalisis: [LIST KOMPETITOR]\nAspek yang Diprioritaskan: [PRICING/PRODUCT/MARKETING/UX/dll]\n\nBuat analisis yang mencakup:\n\n1. **Competitor Profile** (per kompetitor)\n   - Business model & revenue stream\n   - Target market & positioning\n   - Key strengths & weaknesses\n   - Recent moves & strategic direction\n\n2. **Comparative Matrix**\n   - Feature comparison table\n   - Pricing comparison\n   - Market positioning map\n\n3. **Gap Analysis**\n   - Apa yang kompetitor nggak cover?\n   - Opportunity space yang tersedia\n\n4. **Strategic Recommendations**\n   - Quick wins (1-3 bulan)\n   - Medium term plays (3-12 bulan)\n   - Competitive moat yang bisa dibangun`,
        exampleInput: 'Bisnis: Aplikasi HR untuk UMKM Indonesia\nKompetitor: Talenta, BambooHR, Mekari Flex\nPrioritas: Pricing, fitur payroll, UX mobile',
        exampleOutput: '# Competitive Analysis: HR Apps for Indonesian SME\n\n## Executive Summary\nPasar HR software untuk UMKM Indonesia masih terfragmentasi...',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-26',
        lastTestedModel: 'Perplexity Pro',
        createdAt: '2026-03-26T10:00:00Z',
      },
    ],
    copyCount: 54,
    viewCount: 167,
    createdAt: '2026-03-26T10:00:00Z',
    updatedAt: '2026-03-26T10:00:00Z',
  },
  {
    id: '8',
    title: 'Sales Proposal Writer',
    description: 'Buat proposal penjualan yang profesional dan persuasif. Dari executive summary sampai pricing table, semua dalam satu prompt.',
    slug: 'sales-proposal-writer',
    categories: ['Sales'],
    tags: ['proposal', 'sales', 'B2B', 'pitch', 'pricing'],
    toolCompatibility: [
      { tool: 'Claude', status: 'best' },
      { tool: 'ChatGPT', status: 'best' },
      { tool: 'Gemini', status: 'works' },
    ],
    youtubeUrl: null,
    mermaidChart: null,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-8',
        promptId: '8',
        versionNumber: 1,
        promptText: `Kamu adalah senior sales consultant B2B. Buat proposal penjualan yang professional dan persuasif.\n\nDetail Proposal:\n- Nama Klien/Perusahaan: [NAMA KLIEN]\n- Produk/Jasa: [YANG DITAWARKAN]\n- Pain Point Klien: [MASALAH YANG MAU DISELESAIKAN]\n- Budget Range: [JIKA DIKETAHUI]\n- Kompetitor yang Mungkin Dipertimbangkan: [JIKA ADA]\n\nStruktur Proposal:\n1. Executive Summary (3 kalimat max)\n2. Understanding Your Challenge\n3. Our Proposed Solution\n4. Why Choose Us (differentiators)\n5. Implementation Plan & Timeline\n6. Pricing & Package Options\n7. Case Study / Social Proof\n8. Next Steps & CTA\n\nTone: Confident tapi tidak arogan. Value-focused, bukan feature-focused.`,
        exampleInput: 'Klien: PT Maju Bersama (retail fashion, 50 toko)\nProduk: Sistem POS + Inventory Management terintegrasi\nPain Point: Stok sering tidak sync antara online dan offline, laporan manual butuh 3 hari\nBudget: ~Rp 150-200 juta/tahun',
        exampleOutput: '# Proposal: Solusi Unified Commerce untuk PT Maju Bersama\n\n## Executive Summary\nPT Maju Bersama saat ini kehilangan potensi pendapatan signifikan akibat inkonsistensi stok...',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-30',
        lastTestedModel: 'Claude Sonnet 4',
        createdAt: '2026-03-30T10:00:00Z',
      },
    ],
    copyCount: 71,
    viewCount: 203,
    createdAt: '2026-03-30T10:00:00Z',
    updatedAt: '2026-03-30T10:00:00Z',
  },
  {
    id: '9',
    title: 'Cash Flow Forecast Analyzer',
    description: 'Analisis dan interpretasi data cash flow bisnis kamu. Dapatkan insight, warning signs, dan rekomendasi actionable.',
    slug: 'cashflow-forecast-analyzer',
    categories: ['Finance'],
    tags: ['cash flow', 'finance', 'forecasting', 'analysis', 'UMKM'],
    toolCompatibility: [
      { tool: 'ChatGPT', status: 'best' },
      { tool: 'Claude', status: 'works' },
      { tool: 'Gemini', status: 'limited' },
    ],
    youtubeUrl: null,
    mermaidChart: null,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-9',
        promptId: '9',
        versionNumber: 1,
        promptText: `Kamu adalah CFO advisor untuk bisnis kecil dan menengah. Bantu analisis cash flow berikut dan berikan insight yang actionable.\n\nData Cash Flow: [PASTE DATA ATAU DESKRIPSI CASH FLOW]\nPeriode: [PERIODE WAKTU]\nIndustri: [JENIS BISNIS]\nTarget: [APA YANG MAU DICAPAI - growth/stability/expansion]\n\nAnalisis yang dibutuhkan:\n1. **Health Check**: Seberapa sehat cash flow saat ini?\n2. **Pattern Recognition**: Pola seasonal atau tren yang terlihat\n3. **Risk Flags**: Warning signs yang perlu diperhatikan\n4. **Runway Analysis**: Berapa lama cash bisa bertahan?\n5. **Recommendations**:\n   - Immediate actions (minggu ini)\n   - Short-term (1-3 bulan)\n   - Strategic (3-12 bulan)\n\nGunakan bahasa yang mudah dipahami non-finance background.`,
        exampleInput: 'Data: Jan Rp 45jt masuk / Rp 52jt keluar, Feb Rp 38jt masuk / Rp 48jt keluar, Mar Rp 61jt masuk / Rp 49jt keluar\nIndustri: Catering & Events\nTarget: Ekspansi buka dapur kedua di Q4 2026',
        exampleOutput: '## Analisis Cash Flow - Catering Business\n\n### 1. Health Check: YELLOW FLAG ⚠️\nDua bulan pertama menunjukkan cash deficit...',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-27',
        lastTestedModel: 'GPT-4o',
        createdAt: '2026-03-27T10:00:00Z',
      },
    ],
    copyCount: 47,
    viewCount: 134,
    createdAt: '2026-03-27T10:00:00Z',
    updatedAt: '2026-03-27T10:00:00Z',
  },
  {
    id: '10',
    title: 'Instagram Caption Batch Creator',
    description: 'Buat 30 caption Instagram sekaligus untuk satu bulan konten. Consistent voice, varied format, ready to post.',
    slug: 'instagram-caption-batch',
    categories: ['Marketing'],
    tags: ['instagram', 'social media', 'caption', 'content calendar', 'copywriting'],
    toolCompatibility: [
      { tool: 'Claude', status: 'best' },
      { tool: 'ChatGPT', status: 'works' },
      { tool: 'Gemini', status: 'works' },
    ],
    youtubeUrl: null,
    mermaidChart: null,
    currentVersion: 1,
    versions: [
      {
        id: 'v1-10',
        promptId: '10',
        versionNumber: 1,
        promptText: `Kamu adalah social media copywriter yang spesialis di Instagram content strategy. Buat [JUMLAH] caption Instagram untuk:\n\nBrand/Bisnis: [NAMA BRAND]\nIndustri: [INDUSTRI]\nTarget Audiens: [DESKRIPSI TARGET]\nTone of Voice: [CONTOH ATAU DESKRIPSI TONE]\nPillar Konten: [LIST PILLAR - misal: edukasi, behind the scene, product, testimonial]\nCTA yang Sering Dipakai: [CONTOH CTA BRAND]\nHastag Utama: [JIKA ADA]\n\nVariasikan format caption:\n- Hook kuat di kalimat pertama\n- Mix panjang: beberapa pendek (1-3 baris), beberapa panjang (storytelling)\n- Sertakan emoji yang sesuai brand\n- Akhiri dengan CTA yang jelas\n- 5 hashtag relevan per caption\n\nOutput: Numbered list, siap copy-paste`,
        exampleInput: 'Brand: Kopi Nusantara (kedai kopi lokal)\nTarget: Anak muda 18-28 tahun, pecinta kopi dan aesthetic\nTone: Cozy, relatable, sedikit poetic\nPillar: edukasi kopi, promo, vibes/aesthetic, cerita origin\nJumlah: 10 caption',
        exampleOutput: '1. [EDUKASI]\nTau nggak, single origin ≠ enak buat semua metode seduh. ☕\n\nKopi Ethiopia Yirgacheffe yang floral dan fruity? Paling oke di pour over...',
        changelog: 'Initial version',
        lastTestedDate: '2026-03-31',
        lastTestedModel: 'Claude Sonnet 4',
        createdAt: '2026-03-31T10:00:00Z',
      },
    ],
    copyCount: 128,
    viewCount: 341,
    createdAt: '2026-03-31T10:00:00Z',
    updatedAt: '2026-03-31T10:00:00Z',
  },
]
