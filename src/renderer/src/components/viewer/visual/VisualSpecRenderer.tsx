import React from 'react'
import type { VisualSpec } from '@shared/visual-spec'
import { AlgoStepperView } from './AlgoStepperView'
import { Calculus2DView } from './Calculus2DView'
import { Linalg2DView } from './Linalg2DView'
import { ConceptGraphView } from './ConceptGraphView'

interface VisualSpecRendererProps {
  spec: VisualSpec
}

export const VisualSpecRenderer: React.FC<VisualSpecRendererProps> = ({ spec }) => {
  switch (spec.kind) {
    case 'algo_stepper':
      return <AlgoStepperView spec={spec} />
    case 'calculus_2d':
      return <Calculus2DView spec={spec} />
    case 'linalg_2d':
      return <Linalg2DView spec={spec} />
    case 'concept_graph':
      return <ConceptGraphView spec={spec} />
  }
}
