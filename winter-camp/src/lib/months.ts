import { CAMP_CONTACT, campRate, hasWinterDates, hasScienceDates, hours, irregular, isBundledPoster, samples, validDate, type Course, type Lesson } from "./winter";

export type Meeting = { course: Course; lesson: Lesson; number: number };
export type Month = {
  id: string;
  label: string;
  offset: number;
  dates: string[];
  count: number;
};

// Calendar keys are local civil dates in Shanghai, never instants in the viewer's time zone.
export function monthFor(id: string): Month {
  const [year, month] = id.split("-").map(Number);
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    id, label: year+" 年 "+month+" 月", offset, count: 0,
    dates: Array.from({length}, (_, n) => id+"-"+String(n + 1).padStart(2, "0"))
  };
}

export function buildSchedule(courses: Course[]) {
  const byDay = new Map<string, Meeting[]>();
  let pending = false;
  for (const course of courses) {
    if (!course.lessons.length) pending = true;
    course.lessons.forEach((lesson, index) => {
      if (!validDate(lesson.date)) { pending = true; return }
      const rows = byDay.get(lesson.date) || [];
      rows.push({course, lesson, number: index + 1});
      byDay.set(lesson.date, rows);
    });
  }
  const days = [...byDay.keys()].sort();
  const index = new Map<string, Month>();
  for (const date of days) {
    byDay.get(date)!.sort((a,b) => hours(a.course,a.lesson).localeCompare(hours(b.course,b.lesson)));
    const id = date.slice(0,7);
    if (!index.has(id)) index.set(id, monthFor(id));
    index.get(id)!.count++;
  }
  const science = courses.length > 0 && courses.every(hasScienceDates);
  const winter = science || (courses.length > 0 && courses.every(hasWinterDates));
  return {months: [...index.values()], byDay, days, pending, winter, science};
}

function printedTimesMatch(c:Course, s:Course){
  return c.id===s.id && c.subject===s.subject && c.grade===s.grade && c.name===s.name &&
    hours(c)===hours(s) && !irregular(c) && hasWinterDates(c);
}

// Only display preprinted times when all four classes still match the advertised schedule.
export function matchesCamp(courses: Course[]) {
  return courses.length===samples.length && samples.every(s=>courses.some(c=>printedTimesMatch(c,s)));
}

// Both grade-eight classes are printed on one sheet. Never alter the saved poster or teacher uploads.
export function withCurrentPoster(course:Course, courses:Course[], contact:string){
  const {poster}=course;
  if(!poster || !isBundledPoster(poster)) return course;
  const printed=samples.filter(s=>s.poster===poster);
  const matches=contact===CAMP_CONTACT && printed.some(s=>s.id===course.id) &&
    printed.every(s=>courses.some(c=>printedTimesMatch(c,s) && campRate(c) &&
      c.lessons.every((l,i)=>l.title===s.lessons[i].title)));
  return matches?course:{...course,poster:null};
}

export function campRest(date:string) {
  return date==="2027-01-27" || date==="2027-02-17";
}
