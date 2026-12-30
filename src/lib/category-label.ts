export function budgetCategoryLabel(name: string): string {
  return name.replace(/(?<![\p{L}\p{N}])(?:santé|sante)(?![\p{L}\p{N}])/giu, (_match, offset: number) => {
    const before = name.slice(0, offset);
    return /(?:épargne|epargne)\s+$/iu.test(before) ? "santé" : "Épargne santé";
  });
}
