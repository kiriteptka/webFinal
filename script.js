

const addBtn = document.getElementById("add-btn");
const helpBtn = document.getElementById("help-btn");
const addBox = document.getElementById("add-course-box");
const helpBox = document.getElementById("help-box");
const addForm = document.getElementById("add-form");

// for the bottom two buttons, adding tasks and help
document.addEventListener("click", (event) => {
    const clickedInside =
        addBox.contains(event.target) ||
        helpBox.contains(event.target) ||
        addBtn.contains(event.target) ||
        helpBtn.contains(event.target);

    if (!clickedInside) {
        closeAll();
    }
});

// function to close when clicking out of the box
function closeAll() {
    addBox.classList.remove("open");
    helpBox.classList.remove("open");
    addBtn.textContent = "+";
    helpBtn.textContent = "?";
}

addBtn.onclick = () => {
    const willOpen = !addBox.classList.contains("open");
    closeAll();
    if (willOpen) {
        addBox.classList.add("open");
        addBtn.textContent = "×";
    }
};

helpBtn.onclick = () => {
    const willOpen = !helpBox.classList.contains("open");
    closeAll();
    if (willOpen) {
        helpBox.classList.add("open");
        helpBtn.textContent = "×";
    }
};

// taking element from forms and sending it to the db (db initiation is later down)
addForm.onsubmit = async (e) => {
    e.preventDefault();

    const taskName = document.getElementById("task-name").value.trim();
    const dueDate = document.getElementById("due-date").value ? new Date(document.getElementById("due-date").value).toISOString() : null;
    const course = document.getElementById("course-select").value;
    const priority = document.getElementById("priority-select").value;

    // not yet implemented due to db issue
    const notes = document.getElementById("add-text").value.trim();


    try {
        const [inserted] = await sql`
            INSERT INTO assignments (
                name,
                due_date,
                course_id,
                priority
            )
                VALUES (
                ${taskName},
                ${dueDate || null},
                ${course || null},
                ${priority || null}
                )
                RETURNING *
        `;

        console.log("Saved task");
        addForm.reset();
        closeAll();
    } catch (err) {
        console.error(err);
    }
    location.reload(true);
};


// adds courses into add task form, this function is called when the schedule is being populated
function populateForm(courses = []){
    const form = document.getElementById("course-select")


    for (const course of courses) {
        const option = document.createElement("option");
        option.value = course.id;
        option.textContent = course.name;
        form.appendChild(option);
    }

}


//adds class into the "todays class" section on top, margin and width are previous itteration where we were trying to get them properly spaced out to simulate the schedule, was scratched, now its consistent
function addClassToday(name, id, margin, room, time,width) {
    const list = document.getElementById("today-class");
    if (!list) return;

    const li = document.createElement("li");
    li.className = "class-bloc";
    li.id = id;
    li.style.marginLeft = margin;
    li.style.width = width;
    li.innerHTML = `
        <h3>${name}</h3>
        Room: ${room}<br>
        ${time} <br>
    `;

    list.appendChild(li);
}


//creates db connection and pulls db
import { neon } from 'https://esm.sh/@neondatabase/serverless';

const DATABASE_URL = 'postgresql://neondb_owner:npg_VCM3oeI9udcK@ep-noisy-art-bd6rszwt-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
const sql = neon(DATABASE_URL);

const dbData = {
    courses: [],
    assignments: [],
    resources: [],
};

const dbById = {
    courses: {},
    assignments: {},
    resources: {},
};

function indexById(rows) {
    return rows.reduce((map, row) => {
        map[row.id] = row;
        return map;
    }, {});
}

//to filter out courses so that it only takes the current semester
let currSem = "Fall 2026";

//gets the start time of the course for calculations
function getStartTime(courseItem) {
    const start = Array.isArray(courseItem?.times)
        ? courseItem.times[0]
        : Array.isArray(courseItem?.time)
            ? courseItem.time[0]
            : null;
    return typeof start === 'number' ? start : Number.MAX_SAFE_INTEGER;
}

//runs at launch and loads all the elements from db for the page
async function loadDatabase() {
    try {
        const [courses, assignments, resources] = await Promise.all([
            sql`SELECT * FROM "courses" ORDER BY "id" ASC`,
            sql`SELECT * FROM "assignments" ORDER BY "due_date" ASC`,
            sql`SELECT * FROM "resources" ORDER BY "id" ASC`,
        ]);

        const sortedCourses = [...courses].sort((a, b) => getStartTime(a) - getStartTime(b));

        dbData.courses = sortedCourses;
        dbData.assignments = assignments;
        console.log(dbData.assignments);
        dbData.resources = resources;

        dbById.courses = indexById(sortedCourses);
        dbById.assignments = indexById(assignments);
        dbById.resources = indexById(resources);

        window.dbData = dbData;
        window.dbById = dbById;
        window.currSem = currSem;

        showCourses();
        loadAssignments();
    } catch (err) {
        console.error('DB failed:', err);
    }
}

//populates the schedule with courses
function showCourses() {
    const coursesList = Array.isArray(window.dbData?.courses)
        ? window.dbData.courses
        : Object.values(window.dbById?.courses || {});

    const activeSemester = window.currSem ?? currSem;
    const filteredCourses = coursesList.filter((item) => item.semester === activeSemester);
    populateForm(filteredCourses);

    const coursesByDay = [[], [], [], [], [], [], []];

    //populates the days array with courses, so each day has all the courses that day
    for (let i = 1; i < 8; i++) {
        for (let j = 0; j < filteredCourses.length; j++) {
            const item = filteredCourses[j];

            if (Array.isArray(item.days) && item.days.includes(i)) {
                coursesByDay[i - 1].push(item);
            }
        }
    }

    //loop through week. the code would populate till sunday, but sat and sun removed to fit the space
    for (let i = 1; i < 8; i++) {
        const dayEl = document.getElementById(`day${i}`);
        if (!dayEl) continue;

        dayEl.querySelectorAll('.day-confirm-btn').forEach((btn) => btn.remove());

        //loop through all course that day if there are any
        const dayCourses = coursesByDay[i - 1];
        if (dayCourses.length > 0) {
            let classID = 1
            let currentTime = 0
            for (let j = 0; j < dayCourses.length; j++) {
                const courseItem = dayCourses[j];
                const btn = document.createElement('button');
                //creates and places the element
                btn.type = 'button';
                btn.className = 'course-btn';
                btn.dataset.course = courseItem.id;
                const label = courseItem.name_short || courseItem.name || 'Untitled Course';

                //formula to get the height as well as the gap, forgot which does which
                let trueStart = (Math.floor(courseItem.times[0]/100) + (courseItem.times[0]%100)/60) - 12
                let strStart = `${Math.floor(trueStart)}:${(trueStart - Math.floor(trueStart))*60}PM`
                if(trueStart < 0){
                     strStart = `${Math.floor(trueStart)+12}:${(trueStart - Math.floor(trueStart))*60}AM`
                }
                let trueEnnd = (Math.floor(courseItem.times[1]/100) + (courseItem.times[1]%100)/60) - 12
                let strTime = `${strStart} - ${Math.floor(trueEnnd)}:${(trueEnnd - Math.floor(trueEnnd))*60}PM`
                if(trueEnnd < 0){
                    strTime = `${strStart} - ${Math.floor(trueEnnd)+12}:${(trueEnnd - Math.floor(trueEnnd))*60}AM`
                }

                btn.textContent = `${label}\n${strTime} \n${courseItem.classroom}`;
                let gapFinder = (((Math.floor(courseItem.times[0]/100) + (courseItem.times[0]%100)/60) - 8) * 7) - currentTime;

                btn.style.marginTop = `${gapFinder.toString()}vh`;
                let trueHeight = (Math.floor(courseItem.times[1]/100) - Math.floor(courseItem.times[0]/100) -1 + ((courseItem.times[1]%100 - courseItem.times[0]) % 100 + 60)/60) * 7;
                if (trueHeight < 0){
                    trueHeight =( (Math.floor(courseItem.times[1]/100) - Math.floor(courseItem.times[0]/100))  + (((courseItem.times[1]%100 - courseItem.times[0] % 100))/60) )*7;
                }
                currentTime += gapFinder + trueHeight;
                btn.style.height = `${trueHeight.toString()}vh`;
                dayEl.appendChild(btn);

            //     populate today courses
                const now = new Date();
                const today = now.getDay() || 7;

                if (today === i){

                    addClassToday(courseItem.name,
                        `class-${classID.toString()}`,
                        '2%',
                        courseItem.classroom,
                        strTime,
                        '15vw'
                    )
                }


            }
        }
    }
    populateCourseFilter(filteredCourses);
    console.log(filteredCourses);
    return coursesByDay;
}


//to start the database function when page loads
document.addEventListener('DOMContentLoaded', loadDatabase);

//function to expand the today container in order to see due tasks if there are too many
document.addEventListener('click', (e) => {
    const container = e.target.closest('.today-container-2');

    document.querySelectorAll('.today-container-2.is-expanded').forEach((el) => {
        if (el !== container) {
            el.classList.remove('is-expanded');
        }
    });

    if (container) {
        container.classList.toggle('is-expanded');
    }
});


//Gets current time in string format
function timeChecker() {
    const now = new Date();
    const rawHours = now.getHours();
    const rawMinutes = now.getMinutes();

    let hour12 = rawHours % 12;
    if (hour12 === 0) hour12 = 12;
    const hours = String(hour12).padStart(2, "0");

    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const period = rawHours >= 12 ? "PM" : "AM";

    const time12 = `${hours} : ${minutes} : ${seconds} ${period}`;


    const el = document.getElementById("timer");
    if (el) {
        el.textContent = `${time12}`;
    }

    let timeDeci = rawHours + (rawMinutes/60)
    let timePosi = ((timeDeci - 8)/12) * 100
}

timeChecker();
setInterval(timeChecker, 1000);



function formatDate(dt) {
    if (!dt) return "";
    const d = dt instanceof Date ? dt : new Date(dt);
    if (Number.isNaN(d.getTime())) return String(dt);

    const p = (n) => String(n).padStart(2, "0");
    const rawHours = d.getHours();
    const ampm = rawHours >= 12 ? "PM" : "AM";
    const hours12 = p(rawHours % 12 || 12);

    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${hours12}:${p(d.getMinutes())} ${ampm}`;
}

//compares to make sure dates match, since due dates are stored as datetime
function dateCompare(dateA, dateB) {
    return (
        dateA.getFullYear() === dateB.getFullYear() &&
        dateA.getMonth() === dateB.getMonth() &&
        dateA.getDate() === dateB.getDate()
    );
}


//runs when database is loaded, loads assignments into the task list and today task
function loadAssignments(){
    const assignmentList = document.getElementById("task-list");
    let id = 0;
    const today = new Date();

    for (const assignment of dbData.assignments) {
        const due = new Date(assignment.due_date);
        let color = '#51B60CFF'
        let green = false
        let red = false
        switch (assignment.status) {
            case "OVERDUE":
                color = '#FF0000'
                red = true
                break;
            case "Complete":
                color = '#4fff47'
                green = true
                break;
            case "In Progress":
                color = '#5684f3'
                break;
            case "Assigned":
                color = '#9e9d9d'

                break;
            default:

                break;
        }
        const trudate = formatDate(assignment.due_date);
        const task = document.createElement("div");
        const course = dbData.courses.find((c) => c.id === assignment.course_id)?.name_short ?? "";

        task.className = "task-container task-btn";
        task.setAttribute("data-task-card", "");
        let taskid = `task-${id++}`
        task.id = assignment.id;
        const assignmentCourse = dbData.courses.find((c) => c.id === assignment.course_id);
        task.dataset.course = assignmentCourse.name;
        task.dataset.priority = assignment.priority;
        task.dataset.status = assignment.status;

        if(green) task.style.setProperty("background", "green", "important");
        if(red) task.style.setProperty("background", "red", "important");

        task.innerHTML = `
        <h3>${course} - ${assignment.name}</h3>
        <div style="display: flex; align-items: center;gap:1vw">Status: <div class="status" style="background:${color}">${assignment.status}</div></div>
        <p>Due: ${trudate}</p>
    `;

        assignmentList.appendChild(task);

        if (!Number.isNaN(due.getTime()) && dateCompare(due, today)) {
            const tasklist = document.getElementById("assignments")
            let a = document.createElement("a");
            a.innerHTML =`
                
            <li class="task-bloc" id=${taskid}>
            <h3>${course} - ${assignment.name}</h3>
            Due ${trudate.slice(-9)}
            </li>
            
            `
            tasklist.appendChild(a);
        }
    }
    applyFilters()
}

//filter
const filterWrapper = document.getElementById("filter-wrapper");
const filterBtn = document.getElementById("filter-btn");
const filterMenu = document.getElementById("filter-menu");
const filterCourse = document.getElementById("filter-course");
const filterPriority = document.getElementById("filter-priority");
const filterStatus = document.getElementById("filter-status");
const filterReset = document.getElementById("filter-reset");
const taskList = document.getElementById("task-list");

const toggleCompleted = document.getElementById("toggle-completed");
const toggleCompletedText = document.getElementById("toggle-completed-text");
const toggleOverdue = document.getElementById("toggle-overdue");
const toggleOverdueText = document.getElementById("toggle-overdue-text");

const filterBindings = [
    { key: "course", el: filterCourse },
    { key: "priority", el: filterPriority },
    { key: "status", el: filterStatus }
].filter((item) => item.el);

function setFilterMenuOpen(isOpen) {
    if (!filterMenu || !filterBtn) return;
    filterMenu.hidden = !isOpen;
    filterBtn.setAttribute("aria-expanded", String(isOpen));
}

function syncToggleLabels() {
    if (toggleCompleted && toggleCompletedText) {
        toggleCompletedText.textContent = toggleCompleted.checked
            ? "Hide Completed"
            : "Show Completed";
    }

    if (toggleOverdue && toggleOverdueText) {
        toggleOverdueText.textContent = toggleOverdue.checked
            ? "Show Overdue"
            : "Hide Overdue";
    }
}

setFilterMenuOpen(false);
if (toggleCompleted) toggleCompleted.checked = false;
if (toggleOverdue) toggleOverdue.checked = false;
syncToggleLabels();

filterBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    setFilterMenuOpen(filterMenu.hidden);
});

document.addEventListener("click", (event) => {
    if (!filterMenu || filterMenu.hidden) return;
    if (!filterWrapper?.contains(event.target)) {
        setFilterMenuOpen(false);
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && filterMenu && !filterMenu.hidden) {
        setFilterMenuOpen(false);
    }
});


//runs during show course and fills the courses filter, this is the only dynamic filter
function populateCourseFilter(courses) {
    if (!filterCourse || !Array.isArray(courses)) return;
    filterCourse.innerHTML = '<option value="">All Courses</option>';
    for (const course of courses) {
        const option = document.createElement("option");
        option.value = String(course.name);
        option.textContent = course.name_short || course.name;
        filterCourse.appendChild(option);
    }
}

//applies filter
function applyFilters() {
    syncToggleLabels();

    const active = Object.fromEntries(
        filterBindings.map(({ key, el }) => [
            el.dataset.filter || key,
            el.value
        ])
    );

    const showCompleted = Boolean(toggleCompleted?.checked);
    const hideOverdue = Boolean(toggleOverdue?.checked);

    const cards = document.querySelectorAll("[data-task-card]");
    cards.forEach((card) => {
        const matchesSelects = Object.entries(active).every(([key, selected]) => {
            if (!selected) return true;
            return card.dataset[key] === selected;
        });

        const status = card.dataset.status || "";
        const isCompleted = status === "Complete" || status === "Completed";
        const isOverdue = status === "OVERDUE";

        const passesCompletedRule = showCompleted || !isCompleted;
        const passesOverdueRule = !hideOverdue || !isOverdue;

        card.hidden = !(matchesSelects && passesCompletedRule && passesOverdueRule);
    });
}

filterBindings.forEach(({ el }) => {
    el.addEventListener("change", applyFilters);
});

toggleCompleted?.addEventListener("change", applyFilters);
toggleOverdue?.addEventListener("change", applyFilters);

filterReset?.addEventListener("click", () => {
    filterBindings.forEach(({ el }) => {
        el.value = "";
    });
    if (toggleCompleted) toggleCompleted.checked = false;
    if (toggleOverdue) toggleOverdue.checked = false;
    applyFilters();
});




//static filters
const STATUS_OPTIONS = ["Assigned", "In Progress", "Complete", "OVERDUE"];
const PRIORITY_OPTIONS = ["Low", "Medium", "High"];

//section for courses and tasks popup
const popup = document.createElement("div");
popup.id = "course-popup";
popup.hidden = true;
Object.assign(popup.style, {
    position: "fixed",
    inset: "0",
    background: "rgba(17, 24, 39, 0.6)",
    display: "grid",
    placeItems: "center",
    padding: "20px",
    zIndex: "9999"
});

const panel = document.createElement("div");
Object.assign(panel.style, {
    position: "relative",
    width: "min(94vw, 820px)",
    height: "min(86vh, 520px)",
    maxWidth: "94vw",
    maxHeight: "90vh",
    background: "transparent",
    borderRadius: "16px",
    overflow: "hidden",
    boxShadow: "0 20px 45px rgba(0, 0, 0, 0.28)"
});

const closebutton = document.createElement("button");
closebutton.type = "button";
closebutton.textContent = "×";
closebutton.setAttribute("aria-label", "Close popup");
Object.assign(closebutton.style, {
    position: "absolute",
    top: "12px",
    right: "12px",
    zIndex: "2",
    width: "32px",
    height: "32px",
    border: "none",
    borderRadius: "999px",
    background: "rgba(255, 255, 255, 0.92)",
    color: "#111827",
    fontSize: "1.25rem",
    lineHeight: "1",
    cursor: "pointer"
});

const frame = document.createElement("iframe");
frame.src = "courseTemp.html";
frame.title = "Course & Task Overview";
Object.assign(frame.style, {
    width: "100%",
    height: "100%",
    border: "none",
    display: "block"
});

panel.append(closebutton, frame);
popup.append(panel);
document.body.append(popup);

let lastTriggerBtn = null;
let pendingPayload = null;
let currentTaskId = null;
let boundFrameDoc = null;

function applyPanelSize(mode) {
    if (mode === "task") {
        Object.assign(panel.style, {
            width: "max(30vw, 290px)",
            height: "455px"
        });
    } else {
        Object.assign(panel.style, {
            width: "min(94vw, 820px)",
            height: "min(86vh, 520px)"
        });
    }
}

function formatDueDate(isoDate) {
    if (!isoDate) return "TBD";
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return String(isoDate);
    return parsed.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function syncTaskOnPage(taskId, field, nextValue) {
    if (taskId == null) return;
    const card =
        document.getElementById(`task-${taskId}`) ||
        document.querySelector(`[data-task-card][data-task="${taskId}"]`);
    if (!card) return;

    if (field === "status") {
        card.dataset.status = nextValue;
        const statusEl = card.querySelector(".status");
        if (statusEl) statusEl.textContent = nextValue;
    } else if (field === "priority") {
        card.dataset.priority = nextValue;
        const priorityEl = card.querySelector(".priority");
        if (priorityEl) priorityEl.textContent = nextValue;
    }
}

async function persistAssignmentField(taskId, field, nextValue) {
    if (field === "status") {
        await sql`
            UPDATE public.assignments
            SET status = ${nextValue}
            WHERE id = ${Number(taskId)}
        `;
    } else {
        await sql`
            UPDATE public.assignments
            SET priority = ${nextValue}
            WHERE id = ${Number(taskId)}
        `;
    }
}

function menuControl(doc) {
    if (!doc || boundFrameDoc === doc) return;
    boundFrameDoc = doc;

    doc.addEventListener("click", (event) => {
        const btn = event.target.closest(".task-detail-card .task-tag-btn");
        if (!btn || btn.dataset.editing === "true") return;

        const isStatus =
            btn.dataset.field === "status" ||
            btn.textContent.trim().startsWith("Status:");
        const field = isStatus ? "status" : "priority";
        const options = isStatus ? STATUS_OPTIONS : PRIORITY_OPTIONS;
        const prefix = isStatus ? "Status:" : "Priority:";
        const currentValue =
            btn.dataset.value ||
            btn.textContent.replace(new RegExp(`^${prefix}\\s*`), "").trim();

        btn.dataset.editing = "true";

        const picker = doc.createElement("span");
        picker.className = "task-tag-picker";

        const select = doc.createElement("select");
        select.className = "task-tag-select";
        select.setAttribute(
            "aria-label",
            isStatus ? "Select status" : "Select priority"
        );

        options.forEach((opt) => {
            const optionEl = doc.createElement("option");
            optionEl.value = opt;
            optionEl.textContent = opt;
            if (opt === currentValue) optionEl.selected = true;
            select.append(optionEl);
        });

        const confirmBtn = doc.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = "task-tag-confirm-btn";
        confirmBtn.textContent = "Confirm";

        const cancelBtn = doc.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "task-tag-cancel-btn";
        cancelBtn.textContent = "Cancel";

        const restoreButton = (valueToShow) => {
            btn.dataset.value = valueToShow;
            btn.textContent = `${prefix} ${valueToShow}`;
            delete btn.dataset.editing;
            if (picker.isConnected) {
                picker.replaceWith(btn);
            }
        };

        cancelBtn.addEventListener("click", () => {
            restoreButton(currentValue);
        });

        confirmBtn.addEventListener("click", async () => {
            const nextValue = select.value;
            select.disabled = true;
            confirmBtn.disabled = true;
            cancelBtn.disabled = true;
            confirmBtn.textContent = "Saving...";

            restoreButton(nextValue);
            syncTaskOnPage(currentTaskId, field, nextValue);

            if (currentTaskId == null) return;

            try {
                await persistAssignmentField(currentTaskId, field, nextValue);
            } catch (err) {
                console.error(`Failed to update ${field} in Neon:`, err);
                restoreButton(currentValue);
                syncTaskOnPage(currentTaskId, field, currentValue);
            }
        });

        picker.append(select, confirmBtn, cancelBtn);
        btn.replaceWith(picker);
        select.focus();
    });
}

async function getCourseData(courseKey) {
    const isNumericId = /^\d+$/.test(String(courseKey).trim());

    const courses = isNumericId
        ? await sql`
            SELECT id, semester, days, times, classroom, comments, name, name_short
            FROM public.courses
            WHERE id = ${Number(courseKey)}
            LIMIT 1
          `
        : await sql`
            SELECT id, semester, days, times, classroom, comments, name, name_short
            FROM public.courses
            WHERE name = ${courseKey} OR name_short = ${courseKey}
            LIMIT 1
          `;

    const course = courses[0];
    if (!course) {
        return {
            mode: "course",
            courseName: `Course not found (${courseKey})`,
            resources: [],
            tasks: []
        };
    }

    const assignments = await sql`
        SELECT id, course_id, name, due_date, status, priority
        FROM public.assignments
        WHERE course_id = ${course.id}
        ORDER BY due_date ASC NULLS LAST, id ASC
      `;

    const assignmentIds = assignments.map((a) => a.id);
    const resources = assignmentIds.length > 0
        ? await sql`
            SELECT id, title, assignment_id, link, filename, type
            FROM public.resources
            WHERE assignment_id = ANY(${assignmentIds})
            ORDER BY id ASC
          `
        : [];

    return {
        mode: "course",
        courseName: course.name,
        resources: resources.map((r) => ({
            id: r.id,
            title: r.title,
            url: r.link || r.filename || "",
            type: r.type,
            assignmentId: r.assignment_id
        })),
        tasks: assignments.map((a) => ({
            id: a.id,
            title: a.name,
            due: formatDueDate(a.due_date),
            status: a.status,
            priority: a.priority
        }))
    };
}

async function getTaskss(taskKey) {
    const isNumericId = /^\d+$/.test(String(taskKey).trim());

    const assignments = isNumericId
        ? await sql`
            SELECT id, course_id, name, due_date, status, priority
            FROM public.assignments
            WHERE id = ${Number(taskKey)}
            LIMIT 1
          `
        : await sql`
            SELECT id, course_id, name, due_date, status, priority
            FROM public.assignments
            WHERE name = ${taskKey}
            LIMIT 1
          `;

    const task = assignments[0];
    if (!task) {
        return {
            mode: "task",
            taskId: null,
            taskName: `Task not found (${taskKey})`,
            courseName: "",
            due: "TBD",
            status: "Assigned",
            priority: "Medium",
            resources: []
        };
    }

    const [courses, resources] = await Promise.all([
        sql`
            SELECT id, name, name_short
            FROM public.courses
            WHERE id = ${task.course_id}
            LIMIT 1
        `,
        sql`
            SELECT id, title, assignment_id, link, filename, type
            FROM public.resources
            WHERE assignment_id = ${task.id}
            ORDER BY id ASC
        `
    ]);

    return {
        mode: "task",
        taskId: task.id,
        taskName: task.name,
        courseName: courses[0]?.name || "",
        due: formatDueDate(task.due_date),
        status: task.status,
        priority: task.priority,
        resources: resources.map((r) => ({
            id: r.id,
            title: r.title,
            url: r.link || r.filename || "",
            type: r.type,

            assignmentId: r.assignment_id
        }))
    };
}

function doList(listEl, items, type) {
    if (!listEl || !Array.isArray(items)) return;

    listEl.innerHTML = "";

    items.forEach((entry) => {
        const item = typeof entry === "string" ? { title: entry } : entry;
        const title = item.title || item.name || "Untitled";

        const li = document.createElement("li");

        if (type === "resources") {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "resource-link-btn";
            if (item.url) btn.dataset.url = item.url;
            if (item.type) btn.dataset.type = item.type;

            const label = document.createElement("span");
            label.textContent = title;

            const arrow = document.createElement("span");
            arrow.className = "resource-link-arrow";



            arrow.setAttribute("aria-hidden", "true");
            arrow.textContent = "↗";

            btn.append(label, arrow);
            li.append(btn);
            listEl.append(li);
            return;
        }

        li.className = "panel-item";

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "panel-item-toggle";
        toggle.setAttribute("aria-expanded", "false");

        const titleSpan = document.createElement("span");
        titleSpan.textContent = title;


        const chevron = document.createElement("span");
        chevron.className = "panel-item-chevron";
        chevron.textContent = "▸";

        toggle.append(titleSpan, chevron);

        const details = document.createElement("div");
        details.className = "panel-item-details";

        const actions = document.createElement("div");
        actions.className = "task-expanded-actions";

        const due = document.createElement("p");
        due.className = "task-due-date";
        const dueStrong = document.createElement("strong");
        dueStrong.textContent = "Due:";
        due.append(dueStrong, ` ${item.due || "TBD"}`);

        const tagsRow = document.createElement("div");
        tagsRow.className = "task-tags-row";

        const statusBtn = document.createElement("button");
        statusBtn.type = "button";
        statusBtn.className = "task-tag-btn";
        statusBtn.dataset.field = "status";
        statusBtn.dataset.value = item.status || "Assigned";
        statusBtn.textContent = `Status: ${item.status || "Assigned"}`;

        const priorityBtn = document.createElement("button");
        priorityBtn.type = "button";
        priorityBtn.className = "task-tag-btn";


        priorityBtn.dataset.field = "priority";
        priorityBtn.dataset.value = item.priority || "Medium";
        priorityBtn.textContent = `Priority: ${item.priority || "Medium"}`;

        tagsRow.append(statusBtn, priorityBtn);

        const resBtn = document.createElement("button");
        resBtn.type = "button";
        resBtn.className = "task-resources-btn";
        resBtn.textContent = "Resources";

        actions.append(due, tagsRow, resBtn);
        details.append(actions);
        li.append(toggle, details);
        listEl.append(li);
    });
}

function addToFrame(payload) {
    if (!payload) return;
    const doc = frame.contentDocument;
    const courseCard = doc?.querySelector(".course-card");
    const taskCard = doc?.querySelector(".task-detail-card");

    if (!courseCard && !taskCard) {
        pendingPayload = payload;
        return;
    }

    menuControl(doc);

    if (payload.mode === "task") {
        currentTaskId = payload.taskId ?? null;

        if (courseCard) courseCard.style.display = "none";
        if (taskCard) {
            taskCard.style.display = "";
            taskCard.style.width = "100%";
            taskCard.style.minWidth = "0";
        }

        const titleEl = doc.querySelector(".task-detail-title");

        if (titleEl && payload.taskName) titleEl.textContent = payload.taskName;

        const courseEl = doc.querySelector(".task-course-name");
        if (courseEl) courseEl.textContent = payload.courseName || "";

        const dueEl = doc.querySelector(".task-detail-card .task-due-date");
        if (dueEl && payload.due) {
            dueEl.innerHTML = "";
            const strong = document.createElement("strong");
            strong.textContent = "Due:";
            dueEl.append(strong, ` ${payload.due}`);
        }

        const tagBtns = doc.querySelectorAll(".task-detail-card .task-tag-btn");
        if (tagBtns[0] && payload.status) {
            tagBtns[0].dataset.field = "status";
            tagBtns[0].dataset.value = payload.status;


            tagBtns[0].textContent = `Status: ${payload.status}`;
        }
        if (tagBtns[1] && payload.priority) {
            tagBtns[1].dataset.field = "priority";
            tagBtns[1].dataset.value = payload.priority;
            tagBtns[1].textContent = `Priority: ${payload.priority}`;
        }

        const taskResourcesList = doc.getElementById("task-detail-resources-list");
        if (taskResourcesList) {
            doList(taskResourcesList, payload.resources, "resources");
        }
    } else {
        if (courseCard) courseCard.style.display = "";
        if (taskCard) taskCard.style.display = "none";

        const nameEl = doc.querySelector(".course-name, .id-name");
        if (nameEl && payload.courseName) nameEl.textContent = payload.courseName;

        const resourcesList = doc.getElementById("course-resources-list");
        if (resourcesList) {
            doList(resourcesList, payload.resources, "resources");
        }

        const tasksList = doc.getElementById("course-tasks-list");
        if (tasksList) {
            doList(tasksList, payload.tasks, "tasks");
        }
    }

    pendingPayload = null;
}

frame.addEventListener("load", () => {
    menuControl(frame.contentDocument);
    if (pendingPayload) {
        addToFrame(pendingPayload);
    }
});

function syncModalDisplay() {
    popup.style.display = popup.hidden ? "none" : "grid";
}

function openPopup(payload, triggerEl) {
    lastTriggerBtn = triggerEl || null;
    applyPanelSize(payload?.mode);
    popup.hidden = false;
    syncModalDisplay();
    addToFrame(payload);
    closebutton.focus();
}

function closePopup() {
    popup.hidden = true;
    syncModalDisplay();
    lastTriggerBtn?.focus();
}

syncModalDisplay();

document.addEventListener("click", async (event) => {
    const courseBtn = event.target.closest(".course-btn");
    if (courseBtn) {
        const courseKey = courseBtn.dataset.course;
        if (!courseKey) return;
        openPopup({ mode: "course", courseName: "Loading..." }, courseBtn);
        const payload = await getCourseData(courseKey);
        addToFrame(payload);
        return;
    }

    const taskBtn = event.target.closest(".task-btn");
    if (taskBtn) {
        const taskKey = taskBtn.dataset.task || taskBtn.id?.replace(/^task-/, "");
        if (!taskKey) return;
        openPopup({ mode: "task", taskName: "Loading..." }, taskBtn);
        const payload = await getTaskss(taskKey);
        addToFrame(payload);
    }
});

closebutton.addEventListener("click", closePopup);

popup.addEventListener("click", (event) => {
    if (event.target === popup) {
        closePopup();
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !popup.hidden) {
        closePopup();
    }
});

//weather api
const OPENWEATHER_API_KEY = "b6a060f4b15d22922a84663c020eab76";
const LAT = 11.5564;
const LON = 104.9282;

async function loadCurrentWeather() {
    const icon = document.getElementById("weather-icon");
    const temps = document.getElementById("weather-temp");
    const descrip = document.getElementById("weather-desc");

    const rain = document.getElementById("weather-rain");
    if (!temps || !descrip || !rain) return;

    const baseParams = `lat=${LAT}&lon=${LON}&units=metric&appid=${OPENWEATHER_API_KEY}`;

    try {
        const [currentRes, forecastRes] = await Promise.all([
            fetch(`https://api.openweathermap.org/data/2.5/weather?${baseParams}`),
            fetch(`https://api.openweathermap.org/data/2.5/forecast?${baseParams}`)
        ]);

        if (!currentRes.ok) throw new Error(`Current weather HTTP ${currentRes.status}`);

        const currentData = await currentRes.json();
        const temp = Math.round(currentData.main?.temp);

        const weatherItem = currentData.weather?.[0];
        const desc = weatherItem?.description || "";
        const iconCode = weatherItem?.icon;

        temps.textContent = Number.isFinite(temp) ? `${temp}°C` : "--°C";
        descrip.textContent = desc;

        if (icon && iconCode) {
            icon.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
            icon.alt = desc || "Current weather icon";
            icon.hidden = false;
        } else if (icon) {
            icon.hidden = true;
        }

        if (forecastRes.ok) {
            const forecastData = await forecastRes.json();
            const popRaw = forecastData.list?.[0]?.pop;
            if (typeof popRaw === "number" && Number.isFinite(popRaw)) {
                rain.textContent = `Rain: ${Math.round(popRaw * 100)}%`;
            } else {
                rain.textContent = "Rain: --%";
            }
        } else {
            rain.textContent = "Rain: --%";
        }
    } catch (err) {
        console.error("Failed to fetch weather:", err);
        if (icon) icon.hidden = true;
        descrip.textContent = "Weather unavailable";
        rain.textContent = "Rain: --%";
    }
}


loadCurrentWeather();