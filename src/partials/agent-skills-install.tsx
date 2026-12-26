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

function skillsCli(skills: string[], agent?: string): string {
  const flags = [...(agent ? [`-a ${agent}`] : []), ...skills.map((name) => `--skill ${name}`)].join(' ');
  return `npx skills add ${REPO_URL} \\\n  ${flags}`;
}

export default function AgentSkillsInstall({ skill }: AgentSkillsInstallProps) {
  const skills = ['openfeature', ...(skill ? [skill] : [])];

  return (
    <details
      className="alert alert--info agent-skills-install"
      data-skills={skills.join(',')}
      style={{ marginBottom: '1rem' }}
    >
      <summary className="agent-skills-install-summary">
        <strong>Using an AI coding agent?</strong>
      </summary>

      <div style={{ marginTop: '1rem' }}>
        <p>
          Install the OpenFeature <Link to="/docs/reference/other-technologies/agent-skills">Agent Skills</Link> so your
          agent follows the specification instead of guessing: the core <code>openfeature</code> skill
          {skill ? (
            <>
              {' '}
              and <code>{skill}</code> for this SDK
            </>
          ) : null}
          .
        </p>

        <p>
          <strong>Any agent</strong> (via <a href="https://skills.sh">skills.sh</a>, which asks which agents to install
          into):
        </p>
        <CodeBlock language="bash">{skillsCli(skills)}</CodeBlock>

        <Details summary={<summary>Claude Code</summary>}>
          <CodeBlock language="bash">
            {[
              '/plugin marketplace add open-feature/skills',
              ...skills.map((name) => `/plugin install ${name}@${MARKETPLACE}`),
            ].join('\n')}
          </CodeBlock>
        </Details>

        <Details summary={<summary>Codex</summary>}>
          <p>In a Codex session, then restart Codex:</p>
          <CodeBlock language="text">
            {skills.map((name) => `$skill-installer install ${REPO_URL}/tree/main/skills/${name}`).join('\n')}
          </CodeBlock>
        </Details>

        <Details summary={<summary>Antigravity CLI</summary>}>
          <CodeBlock language="bash">{skillsCli(skills, 'antigravity')}</CodeBlock>
        </Details>

        <Details summary={<summary>Pi</summary>}>
          <p>
            Installs all the skills; add <code>-l</code> for the current project only:
          </p>
          <CodeBlock language="bash">{'pi install git:github.com/open-feature/skills'}</CodeBlock>
        </Details>

        <Details summary={<summary>OpenCode</summary>}>
          <CodeBlock language="bash">{skillsCli(skills, 'opencode')}</CodeBlock>
        </Details>
      </div>
    </details>
  );
}
