/**
 * Thực nghiệm cho bài báo: so sánh chi phí gas của các chiến lược ghi nhận
 * và đo thời gian xử lý ngoài chuỗi (SHA-256, Merkle Tree, Merkle Proof).
 *
 * Chỉ chạy trên mạng Hardhat cục bộ (không tốn POL thật):
 *   npx hardhat run scripts/benchmark-gas.ts --build-profile production
 */
import { network } from "hardhat";
import { createHash, randomBytes } from "node:crypto";
import { performance } from "node:perf_hooks";

type Step = { hash: string; position: "left" | "right" };

// --- Sao chép đúng thuật toán của MerkleService (Backend) ---
const sha = (b: Buffer | string, enc?: BufferEncoding) =>
  "0x" + createHash("sha256").update(b as any, enc as any).digest("hex");
const hashPair = (l: string, r: string) => sha(l.slice(2) + r.slice(2), "utf8");

function buildMerkle(leaves: string[]) {
  const proofs: Step[][] = leaves.map(() => []);
  let level = leaves.map((hash, i) => ({ hash, idx: [i] }));
  while (level.length > 1) {
    const next: typeof level = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const hasRight = i + 1 < level.length;
      const right = hasRight ? level[i + 1] : left;
      for (const k of left.idx) proofs[k].push({ hash: right.hash, position: "right" });
      if (hasRight) for (const k of right.idx) proofs[k].push({ hash: left.hash, position: "left" });
      next.push({
        hash: hashPair(left.hash, right.hash),
        idx: hasRight ? [...left.idx, ...right.idx] : [...left.idx],
      });
    }
    level = next;
  }
  return { root: level[0].hash, proofs };
}

function verify(leaf: string, proof: Step[], root: string) {
  let h = leaf;
  for (const s of proof) h = s.position === "left" ? hashPair(s.hash, h) : hashPair(h, s.hash);
  return h === root;
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const std = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1));
};
const randomLeaf = () => sha(randomBytes(64));

const connection = await network.create();
try {
  const { ethers } = connection;
  const chain = await ethers.provider.getNetwork();
  if (chain.chainId !== 31337n) throw new Error("Benchmark chỉ chạy trên mạng Hardhat cục bộ.");

  const registry = await ethers.deployContract("ContractRegistry");
  await registry.waitForDeployment();

  const anchor = async (root: string) => {
    const tx = await registry.anchorBatch(root);
    const receipt = await tx.wait();
    return Number(receipt!.gasUsed);
  };

  // 1) Gas của lần ghi nhận đầu tiên (batchCount 0 -> 1) và các lần tiếp theo
  const RUNS = 30;
  const firstGas = await anchor(randomLeaf());
  const gasRuns: number[] = [];
  for (let i = 0; i < RUNS; i++) gasRuns.push(await anchor(buildMerkle([randomLeaf(), randomLeaf()]).root));
  const g = mean(gasRuns);
  console.log("\n=== 1. Gas cua anchorBatch ===");
  console.log(`Lan dau tien: ${firstGas}`);
  console.log(`${RUNS} lan tiep theo: mean=${g.toFixed(1)} std=${std(gasRuns).toFixed(2)} min=${Math.min(...gasRuns)} max=${Math.max(...gasRuns)}`);

  // 2) So sánh chiến lược cho 1 hợp đồng (2 tài liệu), mỗi chiến lược đo RUNS lần
  //    (a) ghi riêng 2 giá trị băm bằng 2 giao dịch anchorBatch
  //    (b) ghi cả 2 giá trị băm trong 1 giao dịch (PairRegistryBench, không Merkle)
  //    (c) ghi 1 Merkle Root (cơ chế hiện tại)
  const pairRegistry = await ethers.deployContract("PairRegistryBench");
  await pairRegistry.waitForDeployment();
  const anchorPair = async (s: string, f: string) => {
    const tx = await pairRegistry.anchorPair(s, f);
    const receipt = await tx.wait();
    return Number(receipt!.gasUsed);
  };
  const pairFirst = await anchorPair(randomLeaf(), randomLeaf()); // pairCount 0 -> 1

  const sepRuns: number[] = [];
  const pairRuns: number[] = [];
  const merkleRuns: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    sepRuns.push((await anchor(randomLeaf())) + (await anchor(randomLeaf())));
    pairRuns.push(await anchorPair(randomLeaf(), randomLeaf()));
    merkleRuns.push(await anchor(buildMerkle([randomLeaf(), randomLeaf()]).root));
  }
  const fmt = (a: number[]) =>
    `mean=${mean(a).toFixed(1)} std=${std(a).toFixed(2)} min=${Math.min(...a)} max=${Math.max(...a)}`;
  const pct = (x: number, base: number) => ((1 - x / base) * 100).toFixed(1) + "%";
  console.log("\n=== 2. Chien luoc cho 1 hop dong (" + RUNS + " lan) ===");
  console.log(`(a) Ghi rieng 2 gia tri bam, 2 giao dich: ${fmt(sepRuns)}`);
  console.log(`(b) Ghi 2 gia tri bam, 1 giao dich:       ${fmt(pairRuns)}  (lan dau: ${pairFirst})`);
  console.log(`(c) Ghi 1 Merkle Root, 1 giao dich:       ${fmt(merkleRuns)}`);
  console.log(`(b) so voi (a): giam ${pct(mean(pairRuns), mean(sepRuns))}`);
  console.log(`(c) so voi (a): giam ${pct(mean(merkleRuns), mean(sepRuns))}`);
  console.log(`(c) so voi (b): giam ${pct(mean(merkleRuns), mean(pairRuns))}  (chenh ${(mean(pairRuns) - mean(merkleRuns)).toFixed(0)} gas)`);

  // 3) Gom lô N hợp đồng (2N nút lá) vào một giao dịch
  console.log("\n=== 3. Gom lo N hop dong ===");
  console.log("N\tlaves\tgas_tx\tgas/hd\t|proof|\tbuild_ms\tverify_ms");
  const results: Record<number, unknown> = {};
  for (const N of [1, 2, 4, 8, 16, 32, 64, 128]) {
    const leaves = Array.from({ length: 2 * N }, randomLeaf);
    const T = 50;
    let tree = buildMerkle(leaves);
    const t0 = performance.now();
    for (let i = 0; i < T; i++) tree = buildMerkle(leaves);
    const buildMs = (performance.now() - t0) / T;
    const t1 = performance.now();
    let ok = true;
    for (let i = 0; i < T; i++) ok = ok && verify(leaves[i % leaves.length], tree.proofs[i % leaves.length], tree.root);
    const verifyMs = (performance.now() - t1) / T;
    if (!ok) throw new Error("Merkle Proof khong hop le");
    const gasTx = await anchor(tree.root);
    const proofLen = tree.proofs[0].length;
    results[N] = { gasTx, perContract: gasTx / N, proofLen, buildMs, verifyMs };
    console.log(`${N}\t${2 * N}\t${gasTx}\t${(gasTx / N).toFixed(0)}\t${proofLen}\t${buildMs.toFixed(4)}\t${verifyMs.toFixed(4)}`);
  }

  // 4) Thời gian băm SHA-256 theo kích thước tài liệu
  console.log("\n=== 4. Thoi gian SHA-256 ===");
  for (const kb of [100, 500, 1024, 5120]) {
    const buf = randomBytes(kb * 1024);
    const T = 30;
    const times: number[] = [];
    for (let i = 0; i < T; i++) {
      const t = performance.now();
      sha(buf);
      times.push(performance.now() - t);
    }
    console.log(`${kb} KB: mean=${mean(times).toFixed(3)} ms std=${std(times).toFixed(3)}`);
  }
} finally {
  await connection.close();
}
