<script lang="ts">
import { attachmentsChange } from '@anki-hebrew/card/changed-from.ts';
import type { MediaDraft } from '@anki-hebrew/card/draft.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/inputs.ts';
import type { ComponentProps } from 'svelte';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import Row from '../ui/Row.svelte';
import Section from '../ui/Section.svelte';
import AudioInputs from './AudioInputs.svelte';
import ImagesInput from './ImagesInput.svelte';

type Spelled = ComponentProps<typeof AudioInputs>['word'];

let {
  media = $bindable(),
  held,
  listeningOn,
  meanings,
  word,
  verbPast,
}: {
  media: MediaDraft;
  // What Anki holds, while there is a note to differ from.
  held: MediaDraft | undefined;
  // Whether the learner has Listening cards on for new words.
  listeningOn: boolean;
  // The filled meanings' English.
  meanings: readonly string[];
  word: Spelled;
  // While the note holds one.
  verbPast: Spelled | undefined;
} = $props();
</script>

<Section title="Media">
  <div>
    <Row name="Images">
      <ChangedFrom
        label="Images"
        change={attachmentsChange(held?.images, media.images, 'image')}
        quoted={false}
        onrestore={() => {
          if (held !== undefined) media.images = [...held.images];
        }}
      >
        <ImagesInput label="Images" bind:images={media.images}>
          <!-- A card usually has one image per meaning, so each meaning gets its own search. -->
          {#snippet links()}
            {#each meanings.length === 0 ? [''] : meanings as meaning, index (index)}
              <ExternalLink
                label={meaning || LINKS['images-en'].label}
                url={buildLinkUrl(LINKS['images-en'], meaning)}
                blankInput="meaning"
              />
            {/each}
            <ExternalLink
              label={word.unpointed.trim() || LINKS['images-he'].label}
              url={buildLinkUrl(LINKS['images-he'], word.unpointed)}
              blankInput={INPUT_NAMES.word}
              lang="he"
            />
          {/snippet}
        </ImagesInput>
      </ChangedFrom>
    </Row>
    <AudioInputs bind:audio={media.audio} held={held?.audio} {listeningOn} {word} {verbPast} />
  </div>
</Section>
