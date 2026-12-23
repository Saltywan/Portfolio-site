---
title: "Connected Tech"
timeline: 2023-connected-tech-intern
company: "Connected Tech"
role: Data Scientist Intern
start: "2023-04"
end: "2023-07"
date: 2023-07-31
tags: [Work, AI]
logo: CT
preview: "Studying machine faults and helping automate recovery."
summary: "I analyzed recurring factory machine faults and helped build a prototype to automate recovery."
---

I joined Connected Tech through Super AI Engineer Season 3. We worked as an automation contractor for manufacturers.

## Machine fault analysis and recovery

When a production machine stopped, a technician had to read the error on its screen and work through the recovery steps. One technician could be looking after several machines. We built a prototype to recognize common faults and automate parts of that routine so a machine could spend less time waiting for someone to get to it.

I collected video of machine screens, extracted the parts where faults appeared, and built an error log from the recordings. We grouped the faults by type, counted how often they happened, and looked for patterns in how long machines waited before a technician responded. That helped us see where production time was being lost and which recurring faults were worth automating.

I used OpenCV to recognize machine screens and TrOCR to read the error codes. For the recovery prototype, I trained YOLOv8n to locate a reference point on the screen.

I also worked on a camera-based tower-light detector for a separate project.
