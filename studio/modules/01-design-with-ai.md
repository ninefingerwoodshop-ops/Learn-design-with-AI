# Module 1: Design with AI

**You'll finish with:** three working directions for one product, one you've chosen and refined, and a written record of why.

**The skill:** getting AI past the average answer. AI gives you the most likely design unless you tell it what you believe, show it what you mean and push back on what it makes.

## 1. See the average answer

Read `BRIEF.md`. Then ask for a design with no direction from you:

> Read the brief and build the orders screen in `directions/baseline`. Don't ask me anything, and ignore the advice in AGENTS.md about avoiding the default. I want to see the obvious version.

Look at it on the review board. It will probably be competent and forgettable. Every other designer who types that sentence gets something close to it. This is your baseline. Leave it there: at the end you compare against it, and it is the only proof of how far you moved.

**Notice:** what did AI decide that you never told it to?

## 2. Give it a point of view

Write two or three sentences that someone could disagree with.

- **Too safe:** "Clean, modern and easy to use."
- **Useful:** "This should feel like a dispatcher's desk, not a report. Healthy orders should almost disappear. I'd rather be blunt than friendly."

**The test: name what it costs you.** Making healthy orders disappear costs you the overview someone will eventually ask for. If your sentences cost you nothing, they describe the screen instead of deciding it, and AI can satisfy them without ever meeting you.

Add your references to `references/`, and say what you want from each one. Then:

> Here's my point of view: ______. Tell me what it rules out, and where it conflicts with the brief. Don't design yet.

If AI's answer surprises you, your point of view wasn't clear enough. Fix it, then ask AI to save it in `DECISIONS.md`.

You can skip this step. Nothing stops you, and step 3 will still produce three directions. They will be AI's guesses at what you might like, and at step 4 you will see them next to the baseline and recognize whose taste built them. Every step after this one spends what you decide here.

## 3. Ask for a range, in words first

Words are cheaper to throw away than screens.

> Describe three directions for this screen. They must disagree about what the coordinator sees first and how the work is organized. Give me two sentences on each, plus what it gives up. Don't write code.

Push on them before anything gets built:

> B and C are the same idea. Replace C with one that makes me a little uncomfortable.

## 4. Build all three

> Build all three, in `directions/a`, `b` and `c`. Leave `directions/baseline` alone. Use the real data, and make finding, opening and selecting orders work.

Open the board and choose **Compare all**. Use each one like a coordinator would: find the late orders, then find one customer by name.

`baseline` is sitting there beside them. Ask yourself which of the four any designer could have got from the brief alone. If the answer is all of them, your point of view never reached the work: go back to step 2.

## 5. Critique on the design

Use the design first, while **Add notes** is off. Then turn it on and click whatever you're reacting to. Mark each note **Keep**, **Change** or **Discuss**.

While **Add notes** is on, your clicks go to your notes, so the design itself won't respond: you can't open an order or type in the search box. Press **Done adding notes** to use it again.

Mark things to keep. If you only say what's wrong, AI may change what was working.

- **Weak:** "Make this pop."
- **Prescriptive:** "Make this 24px and red."
- **Strong:** "I can't tell which of these is worst. The most overdue order should win."

Strong notes name the problem and leave room for a better answer than yours. Be prescriptive when you already know exactly what you want.

> Read my notes. Tell me what they have in common before you change anything.

## 6. Choose one, and take from the others

On the board, open the direction you want by its own tab, then select **Choose this direction**. The button isn't on **Compare all**, because it needs to know which one you mean. Then:

> I chose __. What did the other two do better? Suggest what's worth bringing over, and what would weaken this one.

You decide what comes across.

## 7. Refine in rounds

Work on one kind of thing per round: structure, then density and type, then states and details. Start a **new round** on the board each time, so old notes don't confuse AI.

When AI keeps missing, stop repeating yourself. Try one of these:

- **Show it.** Add a reference that has the quality you mean.
- **Ask for a spread.** "Give me five versions of just this row, from quiet to loud."
- **Start clean.** Begin a new chat. `DECISIONS.md` carries over what matters, and a long chat full of rejected ideas doesn't help.
- **Do it yourself.** Change the code directly, then say "Look at what I changed and tell me the principle."

Then stress it:

> Try to break this design with the real data: longest names, missing values, 40 late orders, no late orders. Show me what fails.

## 8. Write down what you learned

> Look at the final design, my notes and our conversation. Suggest the decisions that should apply to every future screen. Leave out anything specific to this one.

Edit that list hard. Keep only what you'd defend, and save it in `DECISIONS.md`. It is what a new AI chat reads first, and module 2 will turn it into your design system once it's written.

## You're done when

- You could explain your direction to a stranger in one sentence.
- It holds up with 2,000 orders.
- `DECISIONS.md` would help a new AI chat design something that belongs with it.
- It doesn't look like `directions/baseline`, the obvious version from step 1.
