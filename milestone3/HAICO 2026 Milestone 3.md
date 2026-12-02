# **Milestone 3: Working System**

**Human-AI Interaction & Collaboration 2026**

**Weight:** 15%  
**Submission:** One final report (PDF) \+ source code (GitHub repository or ZIP) \+ demonstration video  
**Submission deadline:** Dec 2, 2026 \- it is a week later than the initial announcement (A 15% deduction will be applied for each working day the submission is late.)

## **A. Objective**

The goal of Milestone 3 is to **implement, demonstrate, and evaluate a working Human-AI interaction system** based on your group project.

Your system does **not** need to be production-ready. However, all the key features you highlighted in your 2nd milestone should be **implemented, and it should enable end-to-end user flows** that address a real user need.

In particular, we want to see:

* **A functioning core experience:** Users can complete at least one important end-to-end task with the implemented system.  
* **Meaningful AI integration:** AI plays a clear, justified role in helping users accomplish the task, rather than being added simply for novelty.  
* **Thoughtful Human-AI interaction:** Users can understand and appropriately influence or respond to the AI's behavior (for example, by providing feedback, refining results, correcting mistakes, or making decisions).

## **B. Required Deliverables**

Submit **three items per group**. You are **not required to deploy or host your application online**, but your system must be fully functional and run reliably in a local environment. Its core functionality must be demonstrated in the video and reproducible using the source code and installation instructions that you provide.

### **1\. Final Report (PDF, 6-8 pages)**

The final report should clearly explain **what you built, how it works, and focus on the implementation of human-AI collaboration elements**. You do **not** need to repeat everything that has already been presented in the previous milestones. 

Please organize the report roughly as follows:

#### **1.1. Motivation & Goal (\~ 0.5 page)**

If the scope of your project has not changed much, very briefly summarize:

* What problem does your system address, and who are the target users?  
* What is the main value of the proposed Human-AI interaction?

If your project scope has changed substantially, please further expand:

* Describe the key changes to your project. What is fundamentally different from your previous proposal? Provide enough detail for us to understand your revised goals.

#### **1.2. Final System & Key User Flows (\~ 2 pages)**

Explain the implemented system using screenshots of key pages, diagrams, or other relevant figures:

* What are the core features that are **actually implemented**?  
* What does the user see and do?  
* Where and how does AI participate in the interaction?  
* How can the user review, influence, refine, correct, or act on the AI's output?

Before submission, please share this section with a friend who has no knowledge about your project, and see whether they can understand what the user experience would be like.

#### **1.3. Implementation & AI Integration (\~ 2 pages)**

Describe the important technical decisions:

* What are the main components of the system (e.g., frontend, backend, AI services, databases, tools)?  
* What AI model(s) or capabilities are used, and for what purpose?  
* How is AI behavior controlled (e.g., prompts, context management, structured outputs, retrieval, tool use, memory, or adaptation)?  
* What design or engineering decisions were necessary to make the core interactions work?

Include a simple architecture diagram if it helps explain the system. You do **not** need to document every implementation detail; the source code will be submitted separately.

#### **1.4. Evaluation & Findings (\~ 2 pages)**

Design **2-3 representative test scenarios** to evaluate whether your system works as intended.

For each scenario, clearly describe:

* **Task:** What is the user trying to accomplish? What are the relevant inputs or conditions?  
* **Expected Result:** How should the system behave if it works correctly?  
* **Actual Behavior:** What actually happened when you tested the system? Did it behave as expected? If not, what went wrong?

Choose scenarios that reflect the **core functions** of your system. Where appropriate, include a challenging scenario to examine how the system handles unexpected inputs or situations.

Briefly summarize your findings, including what works well, what does not, and any important limitations identified through testing.

#### **1.5. Limitations & Future Work (\~ 0.5 page)**

Very lightly discuss what aspects of the system are incomplete or unreliable.

### **2\. Source Code (ZIP File)**

Submit **one ZIP file** containing the complete source code needed to reproduce the core system. If the file exceeds the file upload limit, **a Google Drive link is accepted. However, we do hope you can submit a ZIP file.** 

Your submission must include:

* The implemented source code, including relevant frontend, backend, and AI integration code (do not submit only a compiled application or screenshots).  
* A `README.md` introducing the project and describing its key features. It should also include a **step-by-step installation and execution instructions**, including commands needed to run the system.  
* Required dependencies, software versions (where relevant), and environment configuration.  
* Instructions for configuring any external services or model APIs.   
* Example inputs, test data, or sample scenarios necessary to try the main user flow.  
* A brief explanation of any known restrictions or unavailable features.

**Important:** Do **not** include API keys, passwords, access tokens, or other secrets in the ZIP file. Use a file such as `.env.example` to document required environment variables.

If your system requires specialized hardware, private data, or third-party accounts, clearly state those requirements. If full reproduction is not feasible, document the constraint and provide sufficient evidence of the implemented behavior in the video and report.

### **3\. Demonstration Video (2–4 Minutes)**

Create a short, engaging video that introduces your system, communicates its value, and **demonstrates the actual implemented functionality**. 

Think of this as a concise product demonstration or advertisement, supported by real footage of the working system.

A suggested structure:

* **Problem & user need (\~30 seconds):** Introduce the problem and why it matters.  
* **Solution & value proposition (\~30 seconds):** Explain what your system does and why it is useful.  
* **Real system demonstration (\~1–2 minutes):** Show the main end-to-end user flow, including the AI's behavior and the user's interactions with its outputs.  
* **Closing (\~30 seconds):** Highlight what the system achieves.

You may use narration, subtitles, animation, or creative editing. However, the video **must** clearly show the actual working system, not only design mockups or conceptual animations. Do **not** present simulated AI responses as if they were generated by the implemented system.

## **C. Submission Format & Rules**

Submit **one set of deliverables per group**. Only one group member needs to make the submission.

| Item | Required submission | Suggested naming convention |
| ----- | ----- | ----- |
| Final report | One PDF, 6–8 pages | `GROUP_N_MILESTONE_3_REPORT.pdf` |
| Source code | One ZIP archive containing source code and installation instructions | `GROUP_N_MILESTONE_3_CODE.zip` |
| Demonstration video | One MP4 file, 2–4 minutes | `GROUP_N_MILESTONE_3_DEMO.mp4` |

Replace `N` with your group number (e.g., `GROUP_11_MILESTONE_3_REPORT.pdf`).

* **Deadline:** December 2, 2026\. A **15% deduction** will be applied for each working day the submission is late.  
* **Language:** English for everything.  
* **Consistency:** The report and video should reflect the functionality actually included in the submitted ZIP file.