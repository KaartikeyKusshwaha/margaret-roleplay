import { Room } from "./Portrait.tsx";
import { sessionCost, type Usage } from "../lib/costs.ts";
import type { Feedback, Mood } from "../lib/types.ts";

const RATING = { strong: "Going well", developing: "Getting there", needs_work: "Work on this" };
const BUTTONS = { strong: 3, developing: 2, needs_work: 1 };
const AREAS = [["communication", "Communication"], ["consent", "Consent"], ["dignity", "Dignity"]] as const;
const usd = (n: number) => `$${n.toFixed(4)}`;

export function FeedbackView({ feedback, mood, usage, seconds, onRestart }: { mood: Mood; feedback: Feedback; usage: Usage; seconds: number; onRestart: () => void }) {
  const cost = sessionCost(usage);
  return (
    <main className="page feedback">
      <div className="banner"><Room mood={mood} /></div>
      <h1>Your feedback</h1>
      <p className="lead">{feedback.summary}</p>
      {AREAS.map(([key, title]) => {
        const a = feedback[key];
        return (
          <section key={key} className="area">
            <header><h2>{title}</h2><span className={`rating ${a.rating}`}>{RATING[a.rating]}<span aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= BUTTONS[a.rating] ? "sewn" : ""} />)}</span></span></header>
            <p>{a.strength}</p>
            {a.quote && <blockquote>You said: “{a.quote}”</blockquote>}
            <p><strong>Next time:</strong> {a.next_time}</p>
          </section>
        );
      })}
      <p className="muted">This is practice feedback written by AI from the words it heard. It isn&apos;t an assessment, and your trainer&apos;s view comes first.</p>
      <button className="primary" onClick={onRestart}>Practise again</button>
      <details className="cost">
        <summary>What this session would cost at paid rates: {usd(cost.total)}</summary>
        <table>
          <tbody>
            <tr><th>Voice</th><td>{usage.cartesiaChars + usage.deepgramChars} characters</td><td>{usd(cost.voice)}</td></tr>
            <tr><th>Listening</th><td>{Math.round(usage.deepgramSeconds + usage.groqSeconds)} seconds</td><td>{usd(cost.listening)}</td></tr>
            <tr><th>Conversation and feedback</th><td>{usage.geminiIn + usage.geminiOut + usage.groqIn + usage.groqOut} tokens</td><td>{usd(cost.thinking)}</td></tr>
            <tr><th>Session length</th><td>{Math.floor(seconds / 60)} min {Math.round(seconds % 60)} s</td><td /></tr>
          </tbody>
        </table>
      </details>
    </main>
  );
}
