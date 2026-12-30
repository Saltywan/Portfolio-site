---
summary: "A prototype that turns lessons into picture flashcards, quizzes and a chatbot for autistic children."
---

A long page of text can be hard for an autistic child to work through. We wanted parents and teachers to be able to upload a lesson as a PDF and get something easier to learn from.

The prototype made three things from the same PDF, all with Llama 3.1 70B:

- **Flashcards:** it rewrites the lesson in simpler language, then makes ten cards in Thai. The front has a cartoon picture from FLUX.1-dev and a short question. The back has the answer and the next part of a story that runs through all ten cards.
- **A quiz:** five multiple-choice questions, marked at the end so you can see what the child understood.
- **A chatbot:** the child can ask about anything that's still confusing. It looks up the relevant part of the lesson with FAISS before answering. When we asked why you add a zero when multiplying by 10, it explained with 7 × 10 = 70.

We also planned to use the quiz scores to adjust the difficulty, and to read the cards aloud in a voice that could be changed for each child.

Our five-person team placed second in the final on 18 August 2024.

![Our team on stage with the first runner-up check, under a screen that reads "1st Runner-Up, Mind AI"](../../assets/photos/comp-krungsri-kmitl-2024.jpg)

![The glass award for first runner-up, in its box](../../assets/photos/comp-krungsri-kmitl-2024-trophy.jpg)
