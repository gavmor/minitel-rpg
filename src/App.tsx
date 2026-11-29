import { signal } from '@preact/signals';
import { FunctionKeys, Menu, PageBuilder, Screen, StatusRow, Title } from 'videotex-ui';

// Compat smoke test: React components from videotex-ui, Preact rendering,
// @preact/signals for state. Nothing from the kit is copied or reimplemented.

const CHOICES = ['PRECOG CHAMBER', 'BALL ROOM', 'CONTAINMENT', 'SCRUB THE FEED'] as const;

export const page = new PageBuilder()
  .fill(1, 0, 4, 40, { bg: 'blue' })
  .moveTo(6, 2)
  .print('DEPT. OF PRECRIME // NORTH SECTOR', { fg: 'cyan' })
  .moveTo(8, 2)
  .print('A red ball is cut. The name is yours.', { fg: 'white' })
  .moveTo(22, 2)
  .print(' SOMMAIRE ', { inverse: true })
  .print(' back to the index', { fg: 'cyan' })
  .build();

export const status = signal('READY');
export const lastKey = signal<string | null>(null);

export function App() {
  return (
    <>
      <Screen page={page} crt baud={1200} palette="color" aria-label="Precrime terminal">
        <StatusRow left="PRECRIME" message={status.value} right="01" />
        <Title level={1} row={4} col={2} bg="blue">
          PRECRIME
        </Title>
        <Menu
          items={[...CHOICES]}
          row={12}
          col={4}
          onSelect={(i) => {
            status.value = CHOICES[i];
          }}
        />
      </Screen>
      <FunctionKeys
        onKey={(key) => {
          lastKey.value = key;
          status.value = key.toUpperCase();
        }}
      />
    </>
  );
}
