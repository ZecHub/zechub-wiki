/*
 * The facts as sentences. `tone` says what a sentence means for the reader:
 * "seen" is something anyone can read, "hidden" is something nobody can.
 */
import { formatZec } from "../amilinkable/zat";
import type { AddressFacts, FirstFrom, TransactionFacts, TransactionType } from "./facts";

export interface Sentence {
  tone: "seen" | "hidden";
  title: string;
  text: string;
}

export interface Report {
  headline: string;
  /** "hidden" when nobody can read anything that matters. */
  tone: Sentence["tone"];
  sentences: Sentence[];
  /** What the facts come from, and what couldn't be checked. */
  basis: string[];
}

const seen = (title: string, text: string): Sentence => ({ tone: "seen", title, text });
const hidden = (title: string, text: string): Sentence => ({ tone: "hidden", title, text });

const count = (n: number) => n.toLocaleString("en-US");
const many = (n: number, one: string, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;
const zec = (zat: number) => `${formatZec(zat).replace(/\.0$/, "")} ZEC`;
const day = (time: number) =>
  new Date(time * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const minute = (time: number) =>
  `${day(time)}, ${new Date(time * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;
const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

function list(names: string[]): string {
  if (names.length > 4) return `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function origin(first: FirstFrom): Sentence {
  switch (first.kind) {
    case "service":
      return seen("Where your first ZEC came from", `It came from ${first.name}. If they know your name, they know whose address this is.`);
    case "mining":
      return seen("Where your first ZEC came from", "It was a mining reward, straight from a block.");
    case "address":
      return seen("Where your first ZEC came from", "It came from another public address. Its owner can watch what you do with the money.");
    case "hidden":
      return hidden("Where your first ZEC came from", "It came out of the private pool, so nobody can read who sent it.");
  }
}

export function addressReport(facts: AddressFacts): Report {
  const { sameOwner, services, toPrivate, fromPrivate, activeHours } = facts;
  const balance = facts.balanceZat ? `There are ${zec(facts.balanceZat)} on this address right now.` : "Nothing right now. But what was here before stays readable.";
  const sentences = [seen("What you have", balance)];

  if (facts.transactions > 0) {
    const [from, to] = [facts.firstSeen, facts.lastSeen];
    const when = from === null || to === null ? "" : day(from) === day(to) ? `, all on ${day(from)}` : `, from ${day(from)} to ${day(to)}`;
    const flow = `${zec(facts.receivedZat)} came in and ${zec(facts.sentZat)} went out`;
    sentences.push(
      seen(
        "What went in and out",
        facts.read < facts.transactions
          ? `In its newest ${many(facts.read, "transaction")}, ${flow}. There are ${count(facts.transactions)} in total${when}.`
          : `${flow}, in ${many(facts.transactions, "transaction")}${when}.`,
      ),
    );
  }
  if (facts.firstFrom) sentences.push(origin(facts.firstFrom));
  if (sameOwner?.service) {
    sentences.push(
      seen("Whose address it is", `It pays together with ${many(sameOwner.others, "other address", "other addresses")}. That's how an exchange, a mining pool or another service works, not one person's wallet.`),
    );
  } else if (sameOwner) {
    const [others, them] = sameOwner.others === 1 ? ["One more address", "it"] : [`${count(sameOwner.others)} more addresses`, "them"];
    sentences.push(
      seen("Your other addresses", `${others} very likely ${sameOwner.others === 1 ? "has" : "have"} the same owner, because this address has paid together with ${them}. Whoever knows one of them can find the rest.`),
    );
  }
  if (services?.length) {
    sentences.push(seen("Who you deal with", `Payments with ${list(services)} are on your record. Explorers know ${services.length === 1 ? "that address" : "those addresses"} by name.`));
  }
  if (facts.incoming > 1) {
    sentences.push(seen("Who can look over your shoulder", `This address got paid ${count(facts.incoming)} times. Everyone who paid you once can see all your other payments too.`));
  }
  if (activeHours && !sameOwner?.service) {
    sentences.push(seen("When you're awake", `Nine out of ten payments were sent between ${hour(activeHours.from)} and ${hour(activeHours.to)} UTC. That's a hint at where in the world you live.`));
  }
  if (facts.partlyPrivate) {
    sentences.push(
      seen("Where a trail goes on", `${many(facts.partlyPrivate, "payment")} went partly into the private pool and partly to a public address. Anyone can follow the public part.`),
    );
  }
  if (fromPrivate.count) {
    sentences.push(seen("What you took out of the private pool", `${zec(fromPrivate.zat)} arrived here from the private pool, in ${many(fromPrivate.count, "transaction")}. If you had put in the same amount shortly before, the two can be linked.`));
  }
  if (toPrivate.count) {
    sentences.push(hidden("What you moved into the private pool", `About ${zec(toPrivate.zat)}, in ${many(toPrivate.count, "transaction")}. Anyone can see that it went in, but not what happened to it afterwards, unless the same amount comes out again soon.`));
  }

  const basis = [];
  if (facts.read < facts.transactions) basis.push(`Payments are read from the newest ${count(facts.read)} of ${count(facts.transactions)} transactions.`);
  if (services === null) basis.push("The links to other addresses and services couldn't be loaded, so there may be more to see.");
  return { headline: "Anyone in the world can read this about your address", tone: "seen", sentences, basis };
}

const HEADLINES: Record<TransactionType, string> = {
  private: "This payment is private",
  "into-private": "Anyone can see that ZEC went into the private pool here",
  "out-of-private": "Anyone can see that ZEC came out of the private pool here",
  "partly-private": "Only a part of this transaction is private",
  "between-pools": "Private, except for the amount that changed pools",
  public: "Everything about this payment is public",
  mining: "This is a mining reward, and it's public",
};

const SENDER_HIDDEN = hidden("Who sent it", "Nobody can read that.");
const RECEIVER_HIDDEN = hidden("Who got it", "Nobody can read that.");
const MESSAGE_HIDDEN = hidden("The message", "If there was a memo, only the receiver can read it.");

function who(tx: TransactionFacts): Sentence[] {
  const senders = seen("Who sent it", `${many(tx.senders, "public address", "public addresses")}, with ${tx.senders === 1 ? "its" : "their"} whole history.`);
  const receivers = seen("Who got it", `${many(tx.receivers, "public address", "public addresses")}, with ${tx.receivers === 1 ? "its" : "their"} whole history.`);
  switch (tx.type) {
    case "private":
      return [SENDER_HIDDEN, RECEIVER_HIDDEN, hidden("How much it was", "Nobody can read that."), MESSAGE_HIDDEN];
    case "between-pools":
      return [SENDER_HIDDEN, RECEIVER_HIDDEN, seen("How much changed pools", `${zec(tx.privateZat)}.`), MESSAGE_HIDDEN];
    case "into-private":
      return [senders, seen("How much it was", `${zec(tx.privateZat)} went into the private pool.`), RECEIVER_HIDDEN, MESSAGE_HIDDEN];
    case "out-of-private":
      return [SENDER_HIDDEN, seen("How much it was", `${zec(tx.publicOutZat)} arrived at the public side.`), receivers];
    case "partly-private":
      return [
        senders,
        seen("How much it was", `${zec(tx.publicInZat)} from public addresses, ${zec(tx.publicOutZat)} to public addresses, and ${zec(tx.privateZat)} across the border of the private pool.`),
        receivers,
      ];
    case "public":
      if (!tx.receivers) return [senders, seen("Who got it", "Nobody else. Everything went back to where it came from.")];
      return [
        senders,
        receivers,
        seen("How much it was", tx.receivers === 1 ? `${zec(tx.publicOutZat)}.` : `Up to ${zec(tx.publicOutZat)}. A part of it may be change that went back to the sender.`),
      ];
    case "mining":
      return [seen("How much it was", `${zec(tx.publicOutZat + tx.privateZat)} for the miner and the development funds.`), seen("Who got it", "Block rewards can always be read, even when they go to a private address.")];
  }
}

function duration(seconds: number): string {
  const minutes = Math.round(Math.abs(seconds) / 60);
  if (minutes < 1) return "Less than a minute";
  if (minutes < 120) return many(minutes, "minute");
  const hours = Math.round(minutes / 60);
  return hours < 48 ? many(hours, "hour") : many(Math.round(hours / 24), "day");
}

export function transactionReport(tx: TransactionFacts): Report {
  const sentences = [...who(tx)];
  if (tx.match) {
    const earlier = tx.match.seconds < 0;
    const direction = tx.type === "into-private" ? "came out of" : "went into";
    sentences.push(
      seen("The other half", `${duration(tx.match.seconds)} ${earlier ? "earlier" : "later"}, a matching amount ${direction} the private pool. Very likely it was the same person, so the private pool didn't hide the connection.`),
    );
  }
  sentences.push(seen("When it was", tx.time === null ? "It's on its way and not in a block yet." : `${minute(tx.time)}.`));
  if (tx.feeZat !== null) sentences.push(seen("What it cost", `A fee of ${zec(tx.feeZat)}.`));
  const crosses = tx.type === "into-private" || tx.type === "out-of-private";
  const basis: string[] = [];
  // ZecBlock only reports clear cases, so silence is not a promise.
  if (crosses && tx.match === undefined) basis.push("Whether a matching deposit or withdrawal exists couldn't be checked right now.");
  if (crosses && tx.match === null) basis.push("No single matching deposit or withdrawal stands out. That's a good sign, but no proof that nobody can connect them.");
  return {
    headline: HEADLINES[tx.type],
    tone: tx.type === "private" ? "hidden" : "seen",
    sentences,
    basis,
  };
}
