export type SyllabusResource = {
  id: string;
  level: string;
  category: string;
  title: string;
  format: string;
  pages?: number;
  sizeMB?: number;
  sourceUrl: string;
  derived?: boolean;
  license: string;
  note?: string;
};

export type SyllabusLevel = {
  id: string;
  label: string;
  short: string;
  description: string;
  note?: string;
  resources: SyllabusResource[];
};

export const SYLLABUS_NOTICE =
  "These are external curriculum and reference materials. Links point to public source pages or files; this app does not host or redistribute the PDFs. Check each source's licence before copying or redistributing. Research papers and some books remain under their authors' or publishers' copyright.";

export const SYLLABUS_LEVELS: SyllabusLevel[] = [
  {
    id: "basic",
    label: "Basic Primary (B1–B6)",
    short: "B1–B6",
    description:
      "NaCCA generic Ghanaian Language curriculum and teacher resource pack for Basic 1–6. There is no Dangme-specific Basic syllabus; teachers localise the generic curriculum.",
    note: "Official NaCCA/curriculumresources materials. Verify current terms on the source site before redistributing.",
    resources: [
      { id: "b1b3", level: "Basic Primary (B1–B6)", category: "Curriculum", title: "Ghanaian Language Curriculum B1–B3 (2019)", format: "PDF", pages: 139, sizeMB: 1.143, sourceUrl: "https://curriculumresources.edu.gh/basic/wp-content/uploads/2026/09/GHANAIAN-LANGUAGE-B1-B3-15.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "b4b6", level: "Basic Primary (B1–B6)", category: "Curriculum", title: "Ghanaian Language Curriculum B4–B6 (2019)", format: "PDF", pages: 119, sizeMB: 1.047, sourceUrl: "https://curriculumresources.edu.gh/basic/wp-content/uploads/2026/09/GHANAIAN-LANGUAGE-B4-B6-12.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "p1p6trp", level: "Basic Primary (B1–B6)", category: "Teaching Resources", title: "NaCCA Teacher Resource Pack P1–P6", format: "PDF", pages: 378, sizeMB: 9.592, sourceUrl: "http://nacca.gov.gh/wp-content/uploads/2019/06/TEACHER-RESOURCE-PACK-P1-P6.pdf", license: "NaCCA - check source terms" },
    ],
  },
  {
    id: "jhs",
    label: "Junior High (B7–B9)",
    short: "B7–B9",
    description:
      "Common Core Programme Ghanaian Language curriculum and B7 teacher resource pack. No Dangme-specific JHS syllabus is published; teachers localise the generic curriculum.",
    note: "Official NaCCA materials. Verify current terms on the source site before redistributing.",
    resources: [
      { id: "b7b9", level: "Junior High (B7–B9)", category: "Curriculum", title: "Ghanaian Language CCP Curriculum B7–B9 (2020)", format: "PDF", pages: 107, sizeMB: 1.086, sourceUrl: "http://nacca.gov.gh/wp-content/uploads/2023/06/GHANAIAN-LANGUAGE.pdf", license: "NaCCA - check source terms" },
      { id: "b7trp", level: "Junior High (B7–B9)", category: "Teaching Resources", title: "NaCCA Teacher Resource Pack B7 Ghanaian Language", format: "PDF", pages: 68, sizeMB: 2.584, sourceUrl: "https://teache.app/resources/nacca/trp-b7-ghanaian-language.pdf", license: "NaCCA/TeachE - check source terms" },
    ],
  },
  {
    id: "shs",
    label: "Senior High (SHS 1–3)",
    short: "SHS 1–3",
    description:
      "Dangme-specific SHS materials begin here: 2010 Dangme syllabus, 2023 SHS curriculum, learner books, teacher manuals, and assessment resources.",
    note: "Mostly curriculumresources.edu.gh / NaCCA materials. Verify current terms on the source site before redistributing.",
    resources: [
      { id: "shs-curr", level: "Senior High (SHS 1–3)", category: "Curriculum", title: "Ghanaian Language SHS Curriculum (2025)", format: "PDF", pages: 149, sizeMB: 2.529, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/03/GHANAIAN-LANGUAGE-Curriculum-5.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs-dangme-2010", level: "Senior High (SHS 1–3)", category: "Old 2010 Syllabus", title: "Dangme Teaching Syllabus SHS 1–3 (2010)", format: "PDF", pages: 55, sizeMB: 0.973, sourceUrl: "https://ghstudents.com/wp-content/uploads/2019/03/dangme-syllabus.pdf", license: "Public syllabus copy - check source terms" },
      { id: "shs-ghlang-2010", level: "Senior High (SHS 1–3)", category: "Old 2010 Syllabus", title: "Ghanaian Languages Teaching Syllabus SHS 1–3 (2010)", format: "PDF", pages: 53, sizeMB: 0.556, sourceUrl: "https://mingycomputersgh.wordpress.com/wp-content/uploads/2015/03/ghanaian-lang-15-10-10.pdf", license: "Public syllabus copy - check source terms" },
      { id: "shs1-plc", level: "Senior High (SHS 1–3)", category: "SHS1 Assessment", title: "PLC Handbook Ghanaian Languages Year 1", format: "PDF", pages: 150, sizeMB: 1.549, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/PLC-Handbook_Ghanaian-Languages_Year-1-4.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tam", level: "Senior High (SHS 1–3)", category: "SHS1 Assessment", title: "Teacher Assessment Manual and Toolkit", format: "PDF", pages: 165, sizeMB: 1.382, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/Teacher-Assessment-Manual-and-Toolkit-_Handbook-for-Teachers-4.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s1", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 1", format: "PDF", pages: 17, sizeMB: 0.631, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/LM-Ghanaian-Language-Dangme-section-1-LVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s2", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 2", format: "PDF", pages: 17, sizeMB: 0.668, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/LM-Ghanaian-Language-Dangme-section-2-LVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s3", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 3", format: "PDF", pages: 23, sizeMB: 0.887, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/LM-Ghanaian-Language-Dangme-section-3-LVesion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s4", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 4", format: "PDF", pages: 19, sizeMB: 0.703, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/LM-Ghanaian-Language-Dangme-section-4-LVerion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s5", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 5", format: "PDF", pages: 13, sizeMB: 0.726, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/LM-Ghanaian-Language-Dangme-section-5-Lversion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s6", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 6", format: "PDF", pages: 19, sizeMB: 1.198, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/LM-Ghanaian-Language-Dangme-section-6-LVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s7", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 7", format: "PDF", pages: 11, sizeMB: 1.047, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/04/LM-Ghanaian-Language-Dangme-section-7-LVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-lm-s8", level: "Senior High (SHS 1–3)", category: "SHS1 Learner", title: "Dangme LM SHS1 Section 8", format: "PDF", pages: 19, sizeMB: 0.995, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/04/LM-Ghanaian-Language-Dangme-section-8-LVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s1", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 1 (Teacher Version)", format: "PDF", pages: 18, sizeMB: 0.671, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/LM-Ghanaian-Language-Dangme-section-1-TVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s2", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 2 (Teacher Version)", format: "PDF", pages: 19, sizeMB: 0.802, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/LM-Ghanaian-Language-Dangme-section-2-TVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s3", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 3 (Teacher Version)", format: "PDF", pages: 24, sizeMB: 0.915, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/LM-Ghanaian-Language-Dangme-section-3-TVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s4", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 4 (Teacher Version)", format: "PDF", pages: 23, sizeMB: 0.743, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/LM-Ghanaian-Language-Dangme-section-4-TVerion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s5", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 5 (Teacher Version)", format: "PDF", pages: 17, sizeMB: 0.782, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/LM-Ghanaian-Language-Dangme-section-5-Tversion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s6", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 6 (Teacher Version)", format: "PDF", pages: 22, sizeMB: 1.619, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/LM-Ghanaian-Language-Dangme-section-6-TVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s7", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 7 (Teacher Version)", format: "PDF", pages: 13, sizeMB: 1.054, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/04/LM-Ghanaian-Language-Dangme-section-7-TVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tv-s8", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme LM SHS1 Section 8 (Teacher Version)", format: "PDF", pages: 22, sizeMB: 1.019, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/04/LM-Ghanaian-Language-Dangme-section-8-TVersion.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tm-b1", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme Teacher Manual SHS1 Book 1", format: "PDF", pages: 66, sizeMB: 8.067, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/dangme-Teacher-Manual-Y1-Bk1-ONLINE.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tm-b2", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher", title: "Dangme Teacher Manual SHS1 Book 2", format: "PDF", pages: 47, sizeMB: 7.705, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/02/Dangme-Teacher-Manual-Y1-bk2-ONLINE.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tm-gen1", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher Generic", title: "Ghanaian Language Teacher Manual Y1 Book 1 (Generic)", format: "PDF", pages: 70, sizeMB: 0.752, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/Ghanaian-Language-5.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs1-tm-gen2", level: "Senior High (SHS 1–3)", category: "SHS1 Teacher Generic", title: "Ghanaian Language Teacher Manual Y1 Book 2 (Generic)", format: "PDF", pages: 44, sizeMB: 0.908, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/Ghanaian-Language-2-4.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs2-plc", level: "Senior High (SHS 1–3)", category: "SHS2 Assessment", title: "PLC Handbook Ghanaian Languages Year 2", format: "PDF", pages: 128, sizeMB: 3.218, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/09/PLC-Ghanaian-Languages-Y2-_online-5.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs2-planner", level: "Senior High (SHS 1–3)", category: "SHS2 Assessment", title: "Year Two Lesson Planner Template", format: "DOCX", sizeMB: 0.027, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/09/Year-Two-Lesson-Planner-Template-38.docx", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs2-tb-gen", level: "Senior High (SHS 1–3)", category: "SHS2 Curriculum", title: "Ghanaian Languages Textbook SHS2 Generic (LVersion)", format: "PDF", pages: 154, sizeMB: 5.961, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/10/Ghanaian-Languages_English-2-LVersion-17.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs2-lm", level: "Senior High (SHS 1–3)", category: "SHS2 Learner", title: "Dangme LM SHS2", format: "PDF", pages: 153, sizeMB: 4.638, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/10/DANGME-LM_Year-2-TV-1.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs2-tm", level: "Senior High (SHS 1–3)", category: "SHS2 Teacher", title: "Dangme Teacher Manual SHS2", format: "PDF", pages: 170, sizeMB: 3.349, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/06/DANGME-YEAR-TWO-TEACHER-MANUAL.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs2-tm-gen", level: "Senior High (SHS 1–3)", category: "SHS2 Teacher Generic", title: "Ghanaian Languages Teacher Manual SHS2 (Generic)", format: "PDF", pages: 174, sizeMB: 3.284, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/06/Ghanaian-Languages_English-5.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs3-app", level: "Senior High (SHS 1–3)", category: "SHS3 Assessment", title: "Y3 Dangme Subject Specific Application", format: "PNG", sizeMB: 0.002, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/09/Y3-DangmeSubjectSpecificApp.png", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs3-tb-gen", level: "Senior High (SHS 1–3)", category: "SHS3 Curriculum", title: "Ghanaian Languages Textbook SHS3 Generic", format: "PDF", pages: 143, sizeMB: 11.152, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/09/Ghanaian-language-English-Version-5.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs3-tb-gen-lv", level: "Senior High (SHS 1–3)", category: "SHS3 Curriculum", title: "Ghanaian Languages Textbook SHS3 Generic (LVersion)", format: "PDF", pages: 129, sizeMB: 11.013, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/09/Ghanaian-Languages-English-LVersion-4.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs3-lm", level: "Senior High (SHS 1–3)", category: "SHS3 Learner", title: "Dangme LM SHS3", format: "PDF", pages: 146, sizeMB: 4.222, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/09/DANGME-LM_Year-3-LV.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs3-lm-alt", level: "Senior High (SHS 1–3)", category: "SHS3 Learner", title: "Dangme LM SHS3 Alternate", format: "PDF", pages: 164, sizeMB: 4.335, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/09/DANGME-LM_Year-3.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs3-tm", level: "Senior High (SHS 1–3)", category: "SHS3 Teacher", title: "Dangme Teacher Manual SHS3", format: "PDF", pages: 228, sizeMB: 3.991, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/09/DANGME-TM_Y3_ONLINE-VERSION.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "shs3-tm-gen", level: "Senior High (SHS 1–3)", category: "SHS3 Teacher Generic", title: "Ghanaian Language Teacher Manual Y3 (Generic)", format: "PDF", pages: 184, sizeMB: 2.715, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/09/Ghanaian-Language-Teacher-Manual-Y3-1-5.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
    ],
  },
  {
    id: "waec",
    label: "WAEC Examinations",
    short: "WAEC",
    description:
      "WASSCE/BECE Ghanaian Language exam materials, Dangme scheme/sample questions, examiner reports, and 2026–2030 prescribed texts.",
    note: "WAEC and public exam materials. Check source terms before redistributing; derived extracts link to their parent source.",
    resources: [
      { id: "waec-bece-sec", level: "WAEC Examinations", category: "BECE", title: "WAEC BECE 2024 Ghanaian Language Section (derived extract)", format: "PDF", pages: 63, sizeMB: 0.659, sourceUrl: "https://waecgh.org/wp-content/uploads/2024/05/2024-BECE-GUIDELINES-SCHEME-AND-STRUCTURE.pdf", derived: true, license: "WAEC - check source terms", note: "Derived extract (pages 56–118 of the parent BECE guidelines document)." },
      { id: "waec-bece-full", level: "WAEC Examinations", category: "BECE", title: "WAEC BECE 2024 Regulations, Scheme and Samples (Ghanaian Language)", format: "PDF", pages: 141, sizeMB: 1.647, sourceUrl: "https://waecgh.org/wp-content/uploads/2024/05/2024-BECE-GUIDELINES-SCHEME-AND-STRUCTURE.pdf", license: "WAEC - check source terms" },
      { id: "waec-dangme-scheme", level: "WAEC Examinations", category: "WASSCE", title: "WAEC Dangme Scheme and Sample Questions", format: "PDF", pages: 5, sizeMB: 0.15, sourceUrl: "https://myschoolgist.com/wp-content/uploads/2016/05/DANGME.pdf", license: "WAEC/public copy - check source terms" },
      { id: "waec-cer-dangme", level: "WAEC Examinations", category: "WASSCE", title: "WAEC WASSCE 2025 Chief Examiner's Report – Dangme Extract (derived)", format: "PDF", pages: 16, sizeMB: 0.471, sourceUrl: "https://waecgh.org/wp-content/uploads/2026/03/cer-wassce-1-10.pdf", derived: true, license: "WAEC - check source terms", note: "Derived extract (pages 207–222 of the full 2025 Chief Examiner's Report)." },
      { id: "waec-cer-full", level: "WAEC Examinations", category: "WASSCE", title: "WAEC WASSCE Chief Examiner's Report 2025 (full)", format: "PDF", pages: 853, sizeMB: 9.489, sourceUrl: "https://waecgh.org/wp-content/uploads/2026/03/cer-wassce-1-10.pdf", license: "WAEC - check source terms" },
      { id: "waec-syllabus", level: "WAEC Examinations", category: "WASSCE", title: "WAEC WASSCE Ghanaian Languages Syllabus", format: "PDF", pages: 5, sizeMB: 0.109, sourceUrl: "https://rachel.worldpossible.org/mods/en-wassce/WASSCESYLABUS/GHANAIAN_LANGUAGES.pdf", license: "WAEC/public copy - check source terms" },
      { id: "waec-texts-2630", level: "WAEC Examinations", category: "WASSCE", title: "WAEC WASSCE Selected Texts 2026–2030 (Dangme)", format: "PDF", pages: 10, sizeMB: 0.244, sourceUrl: "https://unified.ghanawaec.org/WAEC/FileDownload/Download/1153346", license: "WAEC - check source terms" },
      { id: "waec-texts-2630-only", level: "WAEC Examinations", category: "WASSCE", title: "WAEC WASSCE Selected Texts 2026–2030 (Dangme Only, derived)", format: "PDF", pages: 1, sizeMB: 0.139, sourceUrl: "https://unified.ghanawaec.org/WAEC/FileDownload/Download/1153346", derived: true, license: "WAEC - check source terms", note: "Derived extract (page 3 of the selected texts document)." },
    ],
  },
  {
    id: "tertiary",
    label: "Tertiary / Teacher Education",
    short: "Tertiary",
    description:
      "UEW programme information and teacher-education references. Course-by-course syllabi are not publicly available; these are official programme pages/handbills.",
    note: "UEW public pages/handbills. Verify current terms on the source site before redistributing.",
    resources: [
      { id: "uew-ba-pdf", level: "Tertiary / Teacher Education", category: "UEW Programme", title: "UEW B.A. Dangme Education Programme (PDF snapshot)", format: "PDF", pages: 3, sizeMB: 1.401, sourceUrl: "https://www.uew.edu.gh/fgle/programmes/ba-dangme-education-englishfrenchgermanlinguistics", license: "UEW public page - check source terms" },
      { id: "uew-ba-txt", level: "Tertiary / Teacher Education", category: "UEW Programme", title: "UEW B.A. Dangme Education Programme (text snapshot)", format: "TXT", sizeMB: 0.002, sourceUrl: "https://www.uew.edu.gh/fgle/programmes/ba-dangme-education-englishfrenchgermanlinguistics", license: "UEW public page - check source terms" },
      { id: "uew-dept-pdf", level: "Tertiary / Teacher Education", category: "UEW Programme", title: "UEW Department of Ga-Dangme Education (PDF snapshot)", format: "PDF", pages: 2, sizeMB: 3.297, sourceUrl: "https://www.uew.edu.gh/dgde", license: "UEW public page - check source terms" },
      { id: "uew-dept-txt", level: "Tertiary / Teacher Education", category: "UEW Programme", title: "UEW Department of Ga-Dangme Education (text snapshot)", format: "TXT", sizeMB: 0.001, sourceUrl: "https://www.uew.edu.gh/dgde", license: "UEW public page - check source terms" },
      { id: "uew-fac-pdf", level: "Tertiary / Teacher Education", category: "UEW Programme", title: "UEW Faculty of Ghanaian Languages Programmes (PDF snapshot)", format: "PDF", pages: 4, sizeMB: 2.303, sourceUrl: "https://www.uew.edu.gh/fgle/programmes", license: "UEW public page - check source terms" },
      { id: "uew-fac-txt", level: "Tertiary / Teacher Education", category: "UEW Programme", title: "UEW Faculty of Ghanaian Languages Programmes (text snapshot)", format: "TXT", sizeMB: 0.004, sourceUrl: "https://www.uew.edu.gh/fgle/programmes", license: "UEW public page - check source terms" },
      { id: "uew-handbill", level: "Tertiary / Teacher Education", category: "UEW Programme", title: "UEW Undergraduate Handbill 2025–2026", format: "PDF", pages: 2, sizeMB: 0.188, sourceUrl: "https://www.uew.edu.gh/sites/default/files/2025-05/2025_undergraduate_handbill.pdf", license: "UEW public document - check source terms" },
    ],
  },
  {
    id: "reference",
    label: "Reference Library",
    short: "Reference",
    description:
      "Dictionary, Bible, literacy, orthography, reference, and research materials. These have mixed licences; check each source before redistributing.",
    note: "Mixed licences. Research papers are author-copyrighted; Bible/open resources have their own terms; Kropp Dakubu dictionary is CC BY 4.0 per syllabus collection README - verify at source.",
    resources: [
      { id: "ref-bible-john", level: "Reference Library", category: "Bible", title: "Dangme Bible – Gospel of John (text PDF)", format: "PDF", pages: 75, sizeMB: 1.645, sourceUrl: "https://archive.org/download/dangme-bible-gospel-of-john/Dangme-Bible-Gospel-of-John_text.pdf", license: "Archive.org/open Bible source - check source terms before redistributing" },
      { id: "ref-bible-usfm", level: "Reference Library", category: "Bible", title: "Dangme Bible Open Living NT & Psalms (USFM ZIP)", format: "ZIP", sizeMB: 0.428, sourceUrl: "https://api.open.bible/artifactContent/83586afc-856f-47c1-912b-8773ae615350", license: "Open.bible - check Open Living Bible terms before redistributing" },
      { id: "ref-bible-usx", level: "Reference Library", category: "Bible", title: "Dangme Bible Open Living NT & Psalms (USX ZIP)", format: "ZIP", sizeMB: 1.025, sourceUrl: "https://api.open.bible/artifactContent/78f3c78d-966e-4ae5-b515-a3fba8c54313", license: "Open.bible - check Open Living Bible terms before redistributing" },
      { id: "ref-dict", level: "Reference Library", category: "Dictionary", title: "Dangme–English Dictionary (Kropp Dakubu, 2013)", format: "PDF", pages: 142, sizeMB: 4.0, sourceUrl: "https://researcharchive.noyam.org/wp-content/uploads/2020/10/NRA010206.pdf", license: "CC BY 4.0 (as recorded in syllabus collection README) - verify at source" },
      { id: "ref-dol1", level: "Reference Library", category: "Literacy", title: "DOL Dangme Literacy Book 1", format: "PDF", pages: 33, sizeMB: 4.981, sourceUrl: "https://web.archive.org/web/2024id_/https://www.dol.gov/sites/dolgov/files/ILAB/DANGME%201.pdf", license: "US DOL/public source via archive - check source terms" },
      { id: "ref-dol2", level: "Reference Library", category: "Literacy", title: "DOL Dangme Literacy Book 2", format: "PDF", pages: 25, sizeMB: 4.006, sourceUrl: "https://web.archive.org/web/2024id_/https://www.dol.gov/sites/dolgov/files/ILAB/DANGME%202.pdf", license: "US DOL/public source via archive - check source terms" },
      { id: "ref-bgl-pdf", level: "Reference Library", category: "Orthography", title: "Bureau of Ghana Languages – Dangme (PDF snapshot)", format: "PDF", pages: 4, sizeMB: 0.141, sourceUrl: "https://web.archive.org/web/2024id_/https://bgl.gov.gh/dangme/", license: "BGL/public source via archive - check source terms" },
      { id: "ref-bgl-txt", level: "Reference Library", category: "Orthography", title: "Bureau of Ghana Languages – Dangme (text snapshot)", format: "TXT", sizeMB: 0.004, sourceUrl: "https://web.archive.org/web/2024id_/https://bgl.gov.gh/dangme/", license: "BGL/public source via archive - check source terms" },
      { id: "ref-wiki-pdf", level: "Reference Library", category: "Reference", title: "Wikipedia – Dangme language (PDF snapshot)", format: "PDF", pages: 4, sizeMB: 0.268, sourceUrl: "https://en.wikipedia.org/wiki/Dangme_language", license: "CC BY-SA (Wikipedia) - check source terms" },
      { id: "ref-wiki-txt", level: "Reference Library", category: "Reference", title: "Wikipedia – Dangme language (text snapshot)", format: "TXT", sizeMB: 0.007, sourceUrl: "https://en.wikipedia.org/wiki/Dangme_language", license: "CC BY-SA (Wikipedia) - check source terms" },
      { id: "ref-wv-pdf", level: "Reference Library", category: "Reference", title: "Wikivoyage – Dangme phrasebook (PDF snapshot)", format: "PDF", pages: 1, sizeMB: 0.05, sourceUrl: "https://en.wikivoyage.org/wiki/Dangme_phrasebook", license: "CC BY-SA (Wikivoyage) - check source terms" },
      { id: "ref-wv-txt", level: "Reference Library", category: "Reference", title: "Wikivoyage – Dangme phrasebook (text snapshot)", format: "TXT", sizeMB: 0.001, sourceUrl: "https://en.wikivoyage.org/wiki/Dangme_phrasebook", license: "CC BY-SA (Wikivoyage) - check source terms" },
      { id: "ref-caesar-2018", level: "Reference Library", category: "Research", title: "Compounding in Dangme (Caesar, 2018)", format: "PDF", pages: 22, sizeMB: 0.186, sourceUrl: "http://publications.uew.edu.gh/2015/sites/default/files/52-73%20Caesar.pdf", license: "Author/publisher copyright - external link only; do not redistribute without permission" },
      { id: "ref-lawer-2017", level: "Reference Library", category: "Research", title: "Compounding in Dangme (Lawer, MPhil 2017)", format: "PDF", pages: 198, sizeMB: 1.886, sourceUrl: "https://ugspace.ug.edu.gh/server/api/core/bitstreams/234cc6c4-a49d-4ddc-a4e1-9063c56acacb/content", license: "Author/university copyright - external link only; do not redistribute without permission" },
      { id: "ref-rosetta-detail", level: "Reference Library", category: "Research", title: "Dangme Language Introductory Survey – Rosetta Detail", format: "PDF", pages: 1, sizeMB: 0.069, sourceUrl: "https://archive.org/download/rosettaproject_ada_detail-1/rosettaproject_ada_detail-1.pdf", license: "Archive.org/Rosetta source - check source terms" },
      { id: "ref-rosetta-phono", level: "Reference Library", category: "Research", title: "Dangme Language Introductory Survey – Rosetta Phonology", format: "PDF", pages: 3, sizeMB: 0.224, sourceUrl: "https://archive.org/download/rosettaproject_ada_phon-1/rosettaproject_ada_phon-1.pdf", license: "Archive.org/Rosetta source - check source terms" },
      { id: "ref-langs-ghana", level: "Reference Library", category: "Research", title: "The Languages of Ghana – Chapter 5 Ga-Dangme (Preview)", format: "PDF", pages: 20, sizeMB: 3.599, sourceUrl: "https://api.pageplace.de/preview/DT0400.9781317406044_A25031909/preview-9781317406044_A25031909.pdf", license: "Publisher copyright - preview link only; do not redistribute" },
    ],
  },
  {
    id: "teachers",
    label: "Teachers' Guide",
    short: "Teachers",
    description:
      "A practical guide for Dangme teachers: NaCCA standards-based planning, classroom delivery, assessment, inclusion, and how to use Kwēnɔ̄kĩ́ to support teaching and student learning.",
    note: "This guide supports teachers using official NaCCA/GES/WAEC syllabi. Always treat the official curriculum documents as the authority for standards, scope, and assessment.",
    resources: [
      { id: "teach-nacca-b1b3", level: "Teachers' Guide", category: "NaCCA Curriculum", title: "Ghanaian Language Curriculum B1–B3 (2019)", format: "PDF", pages: 139, sizeMB: 1.143, sourceUrl: "https://curriculumresources.edu.gh/basic/wp-content/uploads/2026/09/GHANAIAN-LANGUAGE-B1-B3-15.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "teach-nacca-b4b6", level: "Teachers' Guide", category: "NaCCA Curriculum", title: "Ghanaian Language Curriculum B4–B6 (2019)", format: "PDF", pages: 119, sizeMB: 1.047, sourceUrl: "https://curriculumresources.edu.gh/basic/wp-content/uploads/2026/09/GHANAIAN-LANGUAGE-B4-B6-12.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "teach-nacca-ccp", level: "Teachers' Guide", category: "NaCCA Curriculum", title: "Ghanaian Language CCP Curriculum B7–B9 (2020)", format: "PDF", pages: 107, sizeMB: 1.086, sourceUrl: "http://nacca.gov.gh/wp-content/uploads/2023/06/GHANAIAN-LANGUAGE.pdf", license: "NaCCA - check source terms" },
      { id: "teach-shs-curr", level: "Teachers' Guide", category: "NaCCA Curriculum", title: "Ghanaian Language SHS Curriculum (2025)", format: "PDF", pages: 149, sizeMB: 2.529, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2026/03/GHANAIAN-LANGUAGE-Curriculum-5.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
      { id: "teach-trp-p1p6", level: "Teachers' Guide", category: "Teacher Resource", title: "NaCCA Teacher Resource Pack P1–P6", format: "PDF", pages: 378, sizeMB: 9.592, sourceUrl: "http://nacca.gov.gh/wp-content/uploads/2019/06/TEACHER-RESOURCE-PACK-P1-P6.pdf", license: "NaCCA - check source terms" },
      { id: "teach-tam-shs1", level: "Teachers' Guide", category: "Teacher Resource", title: "SHS1 Teacher Assessment Manual and Toolkit", format: "PDF", pages: 165, sizeMB: 1.382, sourceUrl: "https://curriculumresources.edu.gh/wp-content/uploads/2025/01/Teacher-Assessment-Manual-and-Toolkit-_Handbook-for-Teachers-4.pdf", license: "NaCCA/curriculumresources.edu.gh - check source terms" },
    ],
  },
];
