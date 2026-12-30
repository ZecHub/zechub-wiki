import { motion } from "framer-motion";
import { SlideProps } from "../DistributedDatabaseVisualizer";

export default function SlideOutro(props: SlideProps) {
  return (
    <div className="relative grid place-items-center lg:min-h-[560px] overflow-hidden rounded-3xl border border-white/5 bg-gredient-to-b from-white/[0.03] to-transparent px-5 py-10 text-center lg:p-12">
      <div className="max-w-3xl">
        <motion.div
          initial={{ opacity: 0, letterSpacing: "0.2em" }}
          animate={{ opacity: 1, letterSpacing: "0.4em" }}
          transition={{ duration: 0.8 }}
          className="mb-6 text-[11px] font-semibold uppercase text-[var(--viz-cyan)]"
        >
          Critical Takeaway
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-3xl font-semibold leading-tight lg:text-5xl tracking-tight"
        >
          Centralized DBs win on{" "}
          <span className="bg-gradient-to-r from-[var(--viz-cyan)] to-[var(--viz-violet)] bg-clip-text text-transparent">
            speed & simplicity
          </span>
          .
          <br />
          Blockchains win on{" "}
          <span className="bg-gradient-to-r from-[var(--viz-emerald)] to-[var(--viz-cyan)] bg-clip-text text-transparent">
            trustlessness
          </span>{" "}
          - at a real cost.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mx-auto mt-6 max-w-xl text-base text-[var(--viz-mute)]"
        >
          Choose the failure model that matches your threat model. If you trust
          an operator, a database is faster, cheaper, and friendlier. If you
          can&apos;t, pay for consensus.
        </motion.p>
      </div>
    </div>
  );
}
