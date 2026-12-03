// The Worker resolves the same recorded rows through verified private asset parts.
import {epochMetadata as metadata} from './r3-ui/r3-reviewed-pr39-history.gen.mjs';
import {isDeliveredReviewedTarget,serveDeliveredReviewedArtifact} from './reviewed-delivery.mjs';

export function createPr39Archive(){
  if(metadata.bodyCount!==0)throw Error('Unprojected reviewed epoch bodies');
  return {
    metadata,
    async body(){return null;},
    async target(target,release,env,origin){
      if(!target||release!==metadata.release||!metadata.widths.includes(target.viewport))return false;
      const id=[target.screen,target.state,target.variant].join('/');
      return isDeliveredReviewedTarget(id,target.viewport,target.artifactHash,env,origin,metadata.epoch);
    },
    async artifact(id,width,hash,env,origin){
      if(typeof id!=='string'||!metadata.widths.includes(width))return null;
      return serveDeliveredReviewedArtifact(id,width,hash,env,origin,metadata.epoch);
    }
  };
}
