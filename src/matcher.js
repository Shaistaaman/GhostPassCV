/* GhostPass CV - field classifier. Pure function, no DOM access, so it can run in a content
 * script, in Node (MCP server) and in tooling. Maps a field's hints to a profile key. */
(function (g) {
  'use strict';

  const AUTOCOMPLETE = {
    'given-name': 'firstName', 'family-name': 'lastName', name: 'fullName',
    email: 'email', tel: 'phone', 'tel-national': 'phone',
    'street-address': 'address', 'address-line1': 'address',
    'address-level2': 'city', 'address-level1': 'state',
    'postal-code': 'postalCode', 'country-name': 'country', country: 'country',
    bday: 'dob', organization: 'currentCompany', 'organization-title': 'currentTitle', url: 'website'
  };

  // Order matters: on equal score the earlier (more specific) rule wins.
  const RULES = [
    ['firstName', /\b(first|given|fore) ?name\b|\bfname\b/],
    ['lastName', /\b(last|sur|family) ?name\b|\blname\b/],
    ['email', /\be ?mail\b/],
    ['linkedin', /linked ?in/],
    ['github', /git ?hub/],
    ['dob', /\b(date of birth|dob|birth ?date|birthday)\b/],
    ['phone', /\b(phone|mobile|cell|telephone|tel|contact (no|number))\b/],
    ['postalCode', /\b(zip|postal|post ?code|pin ?code)\b/],
    ['city', /\b(city|town)\b/],
    ['state', /\b(state|province|region)\b/, /\b(statement|united)\b/],
    ['country', /\bcountry\b/],
    ['address', /\b(street|address)\b/, /\b(e ?mail|web|ip|url)\b/],
    ['website', /\b(website|web site|portfolio|personal site|homepage|url)\b/, /linked ?in|git ?hub/],
    ['totalExperienceYears',
      /\byears? of (work |professional |total |relevant )?experience\b|\b(total|overall|relevant) (work |professional )?experience\b|\bexperience (in|\(in)? ?years\b|\byoe\b/],
    ['graduationYear', /\b(graduation|grad|passing|completion) ?(year|date)\b|\byear of (graduation|passing)\b/],
    ['jobStart', /\b(employment|job|work)\b.{0,15}\b(start|from)\b|\b(start|from)\b.{0,15}\b(employment|job|work)\b/],
    ['jobEnd', /\b(employment|job|work)\b.{0,15}\b(end|to)\b|\b(end|to)\b.{0,15}\b(employment|job|work)\b/],
    ['jobDescription', /\b(responsibilit\w*|job description|duties|work description|roles? and responsibilit\w*)\b/],
    ['currentCompany', /\b(company|employer|organi[sz]ation)\b/, /\b(university|school|college)\b/],
    ['currentTitle', /\b(job title|position|designation|occupation|current (role|title)|role)\b/, /\b(appl\w*|desired|expected|open|interested|preferred)\b/],
    ['institution', /\b(university|college|school|institution|institute|alma mater)\b/],
    ['degree', /\b(degree|qualification|education(al)? level|level of education)\b/],
    ['fieldOfStudy', /\b(major|field of study|discipline|specializ\w+|specialis\w+|course|branch|program(me)?)\b/],
    ['gpa', /\b(gpa|cgpa|grade|percentage|marks)\b/],
    ['skills', /\b(skills?|technologies|competenc\w+)\b/],
    ['summary', /\b(summary|about (you|yourself|me)|cover letter|bio|personal statement|tell us about yourself|professional profile)\b/],
    ['fullName',
      /\b(full|complete|legal|candidate|applicant|your) name\b|^name$|^name of (the )?(applicant|candidate)$/,
      /\b(company|school|university|college|user|file|employer|organi[sz]ation|reference|referee|institution)\b/]
  ];

  const MIN_SCORE = 2;

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_\-.[\]()*:/\\]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /**
   * @param {{label?:string, placeholder?:string, aria?:string, name?:string, id?:string,
   *          autocomplete?:string, type?:string}} hints
   * @returns {{key:string, score:number}|null}
   */
  function classify(hints) {
    const ac = String(hints.autocomplete || '').toLowerCase().split(/\s+/).pop();
    if (AUTOCOMPLETE[ac]) return { key: AUTOCOMPLETE[ac], score: 100 };

    const sources = [
      [norm(hints.label), 3],
      [norm(hints.aria), 2],
      [norm(hints.placeholder), 2],
      [norm(`${hints.name || ''} ${hints.id || ''}`), 2]
    ].filter(([text]) => text);

    let best = null;
    for (const [key, re, not] of RULES) {
      let score = 0;
      for (const [text, weight] of sources) {
        if (re.test(text) && !(not && not.test(text))) score += weight;
      }
      if (score && (!best || score > best.score)) best = { key, score };
    }

    const type = String(hints.type || '').toLowerCase();
    if (type === 'email' && (!best || best.score < 3)) best = { key: 'email', score: 3 };
    if (type === 'tel' && (!best || best.score < 3)) best = { key: 'phone', score: 3 };

    return best && best.score >= MIN_SCORE ? best : null;
  }

  const api = { classify, norm, MIN_SCORE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.GhostMatcher = api;
})(globalThis);
