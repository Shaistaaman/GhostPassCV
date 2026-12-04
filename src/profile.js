/* GhostPass CV - profile data model and derived values.
 * Dates are stored as "YYYY-MM" (months) or "YYYY-MM-DD" (date of birth). */
(function (g) {
  'use strict';

  const emptyProfile = () => ({
    personal: {
      firstName: '', lastName: '', email: '', phone: '', dob: '',
      address: '', city: '', state: '', postalCode: '', country: '',
      linkedin: '', github: '', website: ''
    },
    summary: '',
    skills: '',
    education: [],
    experience: []
  });
  const emptyEducation = () => ({ institution: '', degree: '', field: '', startDate: '', endDate: '', gpa: '' });
  const emptyExperience = () => ({ company: '', title: '', startDate: '', endDate: '', current: false, description: '' });

  const monthIndex = (ym) => {
    const m = /^(\d{4})-(\d{2})/.exec(ym || '');
    return m ? Number(m[1]) * 12 + (Number(m[2]) - 1) : null;
  };
  const nowIndex = (now) => now.getFullYear() * 12 + now.getMonth();

  /** Total months worked. Overlapping jobs are merged so nothing is counted twice. */
  function totalExperienceMonths(experience, now = new Date()) {
    const spans = [];
    for (const e of experience || []) {
      const start = monthIndex(e.startDate);
      if (start === null) continue;
      const end = e.current || !e.endDate ? nowIndex(now) : monthIndex(e.endDate);
      if (end === null || end < start) continue;
      spans.push([start, end]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let total = 0;
    let curStart = null;
    let curEnd = null;
    for (const [s, e] of spans) {
      if (curStart === null) { curStart = s; curEnd = e; continue; }
      if (s <= curEnd) { curEnd = Math.max(curEnd, e); continue; }
      total += curEnd - curStart + 1;
      curStart = s; curEnd = e;
    }
    if (curStart !== null) total += curEnd - curStart + 1;
    return total;
  }

  const mostRecentJob = (experience, now = new Date()) => {
    const rank = (e) => (e.current || !e.endDate ? nowIndex(now) + 1 : monthIndex(e.endDate) ?? -1);
    return [...(experience || [])].filter((e) => e.company || e.title)
      .sort((a, b) => rank(b) - rank(a) || (monthIndex(b.startDate) ?? 0) - (monthIndex(a.startDate) ?? 0))[0] || null;
  };
  const mostRecentEducation = (education) =>
    [...(education || [])].filter((e) => e.institution || e.degree)
      .sort((a, b) => (monthIndex(b.endDate) ?? 0) - (monthIndex(a.endDate) ?? 0))[0] || null;

  /** Flat map of fill keys -> values. Empty values are omitted. */
  function derive(profile, now = new Date()) {
    const p = profile.personal || {};
    const months = totalExperienceMonths(profile.experience, now);
    const job = mostRecentJob(profile.experience, now);
    const edu = mostRecentEducation(profile.education);
    const years = Math.round((months / 12) * 10) / 10;

    const values = {
      firstName: p.firstName, lastName: p.lastName,
      fullName: [p.firstName, p.lastName].filter(Boolean).join(' '),
      email: p.email, phone: p.phone, dob: p.dob,
      address: p.address, city: p.city, state: p.state, postalCode: p.postalCode, country: p.country,
      linkedin: p.linkedin, github: p.github, website: p.website,
      summary: profile.summary, skills: profile.skills,
      totalExperienceYears: months ? String(years) : '',
      totalExperienceMonths: months ? String(months) : '',
      currentCompany: job && job.company, currentTitle: job && job.title,
      jobStart: job && job.startDate, jobEnd: job && !job.current ? job.endDate : '',
      jobDescription: job && job.description,
      institution: edu && edu.institution, degree: edu && edu.degree, fieldOfStudy: edu && edu.field,
      eduStart: edu && edu.startDate, eduEnd: edu && edu.endDate,
      graduationYear: edu && edu.endDate ? edu.endDate.slice(0, 4) : '',
      gpa: edu && edu.gpa
    };
    for (const k of Object.keys(values)) if (!values[k]) delete values[k];
    return values;
  }

  const api = { emptyProfile, emptyEducation, emptyExperience, totalExperienceMonths, derive };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.GhostProfile = api;
})(globalThis);
