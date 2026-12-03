import React from 'react';
import Link from '@docusaurus/Link';
import CodeBlock from '@theme/CodeBlock';
import Details from '@theme/Details';

interface AgentSkillsInstallProps {
  /** The SDK skill for this page, for example `openfeature-go`. Omit when only the core skill applies. */
  skill?: string;
}

const REPO_URL = 'https://github.com/open-feature/skills';
const MARKETPLACE = 'openfeature-skills';

function skillsCli(skills: string[], agent: string): string {
  return `npx skills add ${REPO_URL} \\\n  -a ${agent} ${skills.map((name) => `--skill ${name}`).join(' ')}`;
}

export default function AgentSkillsInstall({ skill }: AgentSkillsInstallProps) {
  const skills = ['openfeature', ...(skill ? [skill] : [])];

  return (
    <details className="alert alert--info agent-skills-install" style={{ marginBottom: '1rem' }}>
      <summary className="agent-skills-install-summary">
        <strong>Using an AI coding agent?</strong>
      </summary>

      <div style={{ marginTop: '1rem' }}>
        <p>
          Install the OpenFeature <Link to="/docs/reference/other-technologies/agent-skills">Agent Skills</Link> so
          your agent follows the specification instead of guessing: the core <code>openfeature</code> skill
          {skill ? (
            <>
              {' '}
              and <code>{skill}</code> for this SDK
            </>
          ) : null}
          .
        </p>

        <p>
          <strong>Claude Code:</strong>
        </p>
        <CodeBlock language="bash">
          {[
            '/plugin marketplace add open-feature/skills',
            ...skills.map((name) => `/plugin install ${name}@${MARKETPLACE}`),
          ].join('\n')}
        </CodeBlock>

        <p>
          <strong>Codex</strong> (via <a href="https://skills.sh">skills.sh</a>):
        </p>
        <CodeBlock language="bash">{skillsCli(skills, 'codex')}</CodeBlock>

        <Details summary={<summary>Gemini CLI</summary>}>
          <CodeBlock language="bash">
            {skills.map((name) => `gemini skills install ${REPO_URL}.git --path skills/${name}`).join('\n')}
          </CodeBlock>
        </Details>

        <Details summary={<summary>OpenCode</summary>}>
          <CodeBlock language="bash">{skillsCli(skills, 'opencode')}</CodeBlock>
        </Details>

        <Details summary={<summary>Pi</summary>}>
          <CodeBlock language="bash">{skillsCli(skills, 'pi')}</CodeBlock>
        </Details>

        <p style={{ marginTop: '1rem', marginBottom: 0 }}>
          For other agents, run the skills.sh command without <code>-a</code> and pick your agent when prompted.
        </p>
      </div>
    </details>
  );
}
