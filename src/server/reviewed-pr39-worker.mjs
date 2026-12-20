// The Worker resolves the same recorded rows through verified private asset parts.
import {epochMetadata as published} from './r3-ui/r3-reviewed-pr39-history.gen.mjs';
import {epochMetadata as authored} from './r3-ui/r3-reviewed-pr39-authored-history.gen.mjs';
import {epochMetadata as pr40} from './r3-ui/r3-reviewed-pr40-history.gen.mjs';
import {epochMetadata as pr44} from './r3-ui/r3-reviewed-pr44-history.gen.mjs';
import {epochMetadata as followup} from './r3-ui/r3-reviewed-qa44-followup-history.gen.mjs';
import {epochMetadata as board} from './r3-ui/r3-reviewed-qa44-board-history.gen.mjs';
import {epochMetadata as price59} from './r3-ui/r3-reviewed-qa44-price-history.gen.mjs';
import {isDeliveredReviewedTarget,serveDeliveredReviewedArtifact} from './reviewed-delivery.mjs';

function privateArchive(metadata){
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

export const createPr40Archive=()=>privateArchive(pr40);
export const createPr44Archive=()=>privateArchive(pr44);
export const createFollowupArchive=()=>privateArchive(followup);
export const createSignatureBoardArchive=()=>privateArchive(board);
export const createPrice59Archive=()=>privateArchive(price59);
export const createPr39Archives=()=>[privateArchive(published),privateArchive(authored)];
