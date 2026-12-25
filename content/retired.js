// Keep original IDs and references available for an administrator to restore.
// A catalog decision (including a permanent deletion) overrides this first pass.
export const retired = new Map([
  ["course", "品牌客户证言，缺少可核对的作业记录和调度细节。"],
  ["night-fleet", "赛事宣传稿，公布了投放计划，缺少执行记录和效果复盘。"],
  ["rough-cost", "品牌赞助访谈，节省金额缺少统一的成本核算依据。"],
  ["maintenance", "面向家用机购买者的综合问答，商用现场维护信息有限。"],
  ["virtual-edge", "EPOS 产品介绍，缺少边界定位的实现或验证过程。"],
  ["mower-rtk", "模组合作发布稿，主要列举产品参数，缺少实测过程。"],
  ["turf-window", "融资宣传报道，主要依据企业自述，缺少现场作业证据。"],
]);
export const retiredOn = "2026-12-25";
