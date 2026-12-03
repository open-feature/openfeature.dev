import React from 'react';
import Link from '@docusaurus/Link';
import CodeBlock from '@theme/CodeBlock';

interface AgentSkillsInstallProps {
  /** The SDK skill for this page, for example `openfeature-go`. Omit when only the core skill applies. */
  skill?: string;
}

const MARKETPLACE = 'openfeature-skills';

export default function AgentSkillsInstall({ skill }: AgentSkillsInstallProps) {
  const plugins = ['openfeature', ...(skill ? [skill] : [])];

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
          <strong>Any agent</strong> (via <a href="https://skills.sh">skills.sh</a>):
        </p>
        <CodeBlock language="bash">{'npx skills add https://github.com/open-feature/skills'}</CodeBlock>

        <p>
          <strong>Claude Code:</strong>
        </p>
        <CodeBlock language="bash">
          {[
            '/plugin marketplace add open-feature/skills',
            ...plugins.map((name) => `/plugin install ${name}@${MARKETPLACE}`),
          ].join('\n')}
        </CodeBlock>
      </div>
    </details>
  );
}
