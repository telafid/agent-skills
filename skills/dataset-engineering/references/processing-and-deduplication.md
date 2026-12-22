# Processing, deduplication and format

Read this file when the user asks how to clean, filter, deduplicate, or format a dataset, or how to read the output of the duplicate script.

## Contents

- Define a duplicate before you run code
- How the script finds duplicates
- Read the script output
- Limits of the script
- Cheap filters and clean-up
- Chat format and templates

## Define a duplicate before you run code

The definition sets the result. Write these four choices down first:

- The unit: document, paragraph, sentence or whole record.
- The match rule: exact match after normalization, or a Jaccard score at a threshold such as 0.8.
- The normalization: case, punctuation, white space and Unicode form.
- Whether a reordered list is a duplicate.

The bundled script normalizes case, punctuation and white space. Word order matters only inside each shingle window. Use the script for prose, prompts and answers. Do not use it for code or for structured text where a single symbol changes the meaning. For those, compare a hash of the raw text, so that only identical files match.

Choose the method by the size of the set. Pairwise comparison suits small sets. Hashing with buckets suits large sets, and the script uses it.

## How the script finds duplicates

Run it from the skill folder:

    python3 scripts/near_duplicates.py train.jsonl --field prompt --field response --out train_dedup.jsonl

The method, in order:

1. Join the fields of each record with a new line. A list of messages uses the content of each message.
2. Normalize the text and group the records with the same text. These are exact duplicates.
3. Build word shingles, with the default of three words per shingle. A text with fewer words than the shingle size gives one shingle.
4. Compute a MinHash signature with 120 permutations from a fixed seed. The output does not change between runs with the same seed.
5. Split the signature into bands. Records that share one band become candidate pairs. The script picks the band and row counts so that a pair at the threshold is a candidate with at least 0.99 chance. It uses the largest row count that still meets this target, because larger rows give fewer false candidates.
6. Confirm each candidate with the exact Jaccard score of its shingle sets. Keep pairs at or above the threshold.
7. Cluster the records with union-find. Keep the first record of each cluster when you use --out.

Options:

- --threshold: the Jaccard score that makes a near-duplicate. The default is 0.8. Lower values find more pairs and need a manual check.
- --shingle: words per shingle. Use 1 or 2 for short texts, such as titles or queries. Larger values need more overlap to match.
- --against: a second file, such as the test set. The script reports overlap and never clusters the second file.
- --drop-overlap: with --against and --out, also remove input records that match the second file. Use it for the final train file. It needs both options.
- --seed: the MinHash seed. Change it only to check that results do not depend on it.

## Read the script output

The output prints the assumptions, the band counts, the recall at the threshold, the exact groups, the near pairs, the clusters and the largest clusters with their line numbers.

- Exact groups are the first check. A large count means a source copies itself, such as a scraped page repeated across crawls.
- Read the sample pairs at the threshold. Make sure they are true duplicates for your task. If a pair at 0.8 looks different, raise the threshold.
- Check the clusters that are largest. A large cluster can mean a template, not a duplicate. Templated records may need a field-level rule instead.
- With --against, check the leak count. Any input record that matches the test set must leave the training data. Use --drop-overlap to remove them.
- With `--drop-overlap`, a cluster keeps its first record that does not match the other file. The printed "records kept" count includes the records dropped for overlap. Check it against the output file.

## Limits of the script

- It keeps all shingle sets in memory. For very large files, split the data by a key such as source, run the script on each part, then check the overlap between parts with --against. Do not split by hash, because near duplicates land in different parts.
- A bucket with many near-identical records makes many candidate pairs. The run slows down in that case. Remove exact copies first, which the script does for you.
- It does not compare records by meaning. Paraphrases with different words need a semantic method, such as embeddings, followed by the same manual check.
- It has no notion of field weight. A long shared system prompt can make different answers look similar. Run it on the response field alone when the prompt is shared.

## Cheap filters and clean-up

Test each step on a small sample before you run it on all data. Time each step, and run the faster step first.

- Keep the original file. Write each step to a new file.
- Strip HTML tags and Markdown when the model should not produce them. Removing extra markup can cut input length a lot.
- Normalize white space, casing and numeric formats. Check the column types afterward, because a float column can be stored as integers.
- Remove records that are empty or very short. Truncate or drop records that are very long, based on the token limit of your training run.
- Filter by source, user, date or metadata when the record should not be used.
- Select a subset by example value only when you have a reliable value score for each example. Otherwise keep the full set.
- Remove personal data and prohibited content with a policy check on every record. Remove prohibited fields from all records, such as names or ZIP codes, when the policy bans them.
- Remove repeated instructions, instructions that are too long or too short, and outputs that repeat the input.
- Check annotator quality by session time and annotator. Late-session labels in one study were lower quality, and some annotators give the same score every time.

## Chat format and templates

- Apply the target model's chat template to every example. A wrong template causes odd bugs in a finetuned model. Print three formatted examples and read them.
- Split the instruction into a system prompt and a user prompt when the target format has both.
- When a few-shot prompt becomes training data, turn each few-shot example into one training example. Send the inference prompt in the exact training format, including the same separators and spaces.
- For multi-turn data, keep the turn order and the role of each message. Tool messages need source and destination labels and an end marker.
- Test two training formats when the format may change the result. Pick the format that scores better on the held-out set.
