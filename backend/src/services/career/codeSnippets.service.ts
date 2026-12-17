import { isValidObjectId } from "mongoose";
import { CODE_LIMITS } from "../../models/career/CodeSubmission.js";
import { CodeSnippetModel, toSnippetDTO } from "../../models/career/CodeSnippet.js";
import type { CreateSnippetInput, UpdateSnippetInput } from "../../schemas/career/code.schema.js";
import { AppError } from "../../utils/AppError.js";

/** Code Lab snippets. Every query is scoped to the owner, so another user's id answers 404, never 403. */

const notFound = () => AppError.notFound("That snippet doesn't exist.");

async function ownSnippet(userId: string, id: string) {
  if (!isValidObjectId(id)) throw notFound();
  const doc = await CodeSnippetModel.findOne({ _id: id, userId });
  if (!doc) throw notFound();
  return doc;
}

export async function listSnippets(userId: string) {
  const docs = await CodeSnippetModel.find({ userId }).sort({ updatedAt: -1 }).limit(CODE_LIMITS.snippets);
  return { snippets: docs.map(toSnippetDTO), limit: CODE_LIMITS.snippets };
}

export async function createSnippet(userId: string, input: CreateSnippetInput) {
  const count = await CodeSnippetModel.countDocuments({ userId });
  if (count >= CODE_LIMITS.snippets) {
    throw new AppError(409, `You can keep up to ${CODE_LIMITS.snippets} snippets. Delete one to save a new one.`, "SNIPPET_LIMIT");
  }
  return toSnippetDTO(await CodeSnippetModel.create({ userId, title: input.title, code: input.code }));
}

export async function getSnippet(userId: string, id: string) {
  return toSnippetDTO(await ownSnippet(userId, id));
}

export async function updateSnippet(userId: string, id: string, input: UpdateSnippetInput) {
  const doc = await ownSnippet(userId, id);
  if (input.title !== undefined) doc.title = input.title;
  if (input.code !== undefined) doc.code = input.code;
  await doc.save();
  return toSnippetDTO(doc);
}

export async function deleteSnippet(userId: string, id: string) {
  const doc = await ownSnippet(userId, id);
  await doc.deleteOne();
}
